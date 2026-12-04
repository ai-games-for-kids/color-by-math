(function (global) {
  "use strict";

  // Geometry helpers for watertight stained-glass regions in a 600x600 viewBox
  // Outer frame is [20, 580] x [20, 580].
  function sampleLine(p0, p1) {
    return [
      [p0[0], p0[1]],
      [p1[0], p1[1]],
    ];
  }

  function sampleQuad(p0, c, p1, steps) {
    const n = steps || 14;
    const pts = [];
    for (let i = 0; i <= n; i += 1) {
      const t = i / n;
      const mt = 1 - t;
      const x = mt * mt * p0[0] + 2 * mt * t * c[0] + t * t * p1[0];
      const y = mt * mt * p0[1] + 2 * mt * t * c[1] + t * t * p1[1];
      pts.push([Math.round(x * 100) / 100, Math.round(y * 100) / 100]);
    }
    return pts;
  }

  function sampleCubic(p0, c1, c2, p1, steps) {
    const n = steps || 18;
    const pts = [];
    for (let i = 0; i <= n; i += 1) {
      const t = i / n;
      const mt = 1 - t;
      const x =
        mt * mt * mt * p0[0] +
        3 * mt * mt * t * c1[0] +
        3 * mt * t * t * c2[0] +
        t * t * t * p1[0];
      const y =
        mt * mt * mt * p0[1] +
        3 * mt * mt * t * c1[1] +
        3 * mt * t * t * c2[1] +
        t * t * t * p1[1];
      pts.push([Math.round(x * 100) / 100, Math.round(y * 100) / 100]);
    }
    return pts;
  }

  function sampleEllipseArc(cx, cy, rx, ry, startDeg, endDeg, steps) {
    const n = steps || 18;
    const pts = [];
    for (let i = 0; i <= n; i += 1) {
      const deg = startDeg + ((endDeg - startDeg) * i) / n;
      const rad = (deg * Math.PI) / 180;
      const x = cx + rx * Math.cos(rad);
      const y = cy + ry * Math.sin(rad);
      pts.push([Math.round(x * 100) / 100, Math.round(y * 100) / 100]);
    }
    return pts;
  }

  function rev(seg) {
    return seg.slice().reverse();
  }

  function chain() {
    const out = [];
    for (let s = 0; s < arguments.length; s += 1) {
      const seg = arguments[s];
      for (let i = 0; i < seg.length; i += 1) {
        const pt = seg[i];
        if (out.length === 0) {
          out.push(pt);
        } else {
          const prev = out[out.length - 1];
          if (Math.hypot(pt[0] - prev[0], pt[1] - prev[1]) > 0.01) {
            out.push(pt);
          }
        }
      }
    }
    if (out.length > 1) {
      const first = out[0];
      const last = out[out.length - 1];
      if (Math.hypot(first[0] - last[0], first[1] - last[1]) <= 0.01) {
        out.pop();
      }
    }
    return out;
  }

  function pointsToPath(pts) {
    if (!pts || pts.length === 0) return "";
    const parts = [`M${pts[0][0]},${pts[0][1]}`];
    for (let i = 1; i < pts.length; i += 1) {
      parts.push(`L${pts[i][0]},${pts[i][1]}`);
    }
    parts.push("Z");
    return parts.join(" ");
  }

  function pointInPolygon(x, y, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0];
      const yi = poly[i][1];
      const xj = poly[j][0];
      const yj = poly[j][1];
      const intersect =
        yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function distToSegment(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(px - ax, py - ay);
    let t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  }

  function distToPolygon(px, py, poly) {
    let minDist = Infinity;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const d = distToSegment(px, py, poly[j][0], poly[j][1], poly[i][0], poly[i][1]);
      if (d < minDist) minDist = d;
    }
    return minDist;
  }

  function computePole(poly) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    poly.forEach((p) => {
      if (p[0] < minX) minX = p[0];
      if (p[1] < minY) minY = p[1];
      if (p[0] > maxX) maxX = p[0];
      if (p[1] > maxY) maxY = p[1];
    });
    const w = maxX - minX;
    const h = maxY - minY;
    const steps = 22;
    let bestX = (minX + maxX) / 2;
    let bestY = (minY + maxY) / 2;
    let bestD = -1;
    for (let ix = 1; ix < steps; ix += 1) {
      const x = minX + (w * ix) / steps;
      for (let iy = 1; iy < steps; iy += 1) {
        const y = minY + (h * iy) / steps;
        if (pointInPolygon(x, y, poly)) {
          const d = distToPolygon(x, y, poly);
          if (d > bestD) {
            bestD = d;
            bestX = x;
            bestY = y;
          }
        }
      }
    }
    return {
      lx: Math.round(bestX * 10) / 10,
      ly: Math.round(bestY * 10) / 10,
      radius: Math.round(bestD * 10) / 10,
    };
  }

  function buildRegions(defs) {
    return defs.map((def) => {
      const pole = computePole(def.points);
      return {
        id: def.id,
        colorId: def.colorId,
        layout: def.layout || "h",
        fontSize: def.fontSize || 15,
        lx: def.lx !== undefined ? def.lx : pole.lx,
        ly: def.ly !== undefined ? def.ly : pole.ly,
        homework: def.homework || null,
        points: def.points,
        d: pointsToPath(def.points),
      };
    });
  }

  // =========================================================================
  // PICTURE 1: AUTUMN TURKEY (41 exact regions)
  // =========================================================================
  function buildTurkeyPicture() {
    const TL = [20, 20];
    const TR = [580, 20];
    const BR = [580, 580];
    const BL = [20, 580];

    // Top edge nodes
    const T_sky1 = [148, 20];
    const T_sky2 = [242, 20];
    const T_f12 = [312, 20];
    const T_f23 = [378, 20];

    // Right edge nodes
    const R_sky = [580, 148];
    const R_f56 = [580, 228];
    const R_f6g = [580, 312];
    const R_g12 = [580, 425];

    // Bottom edge nodes
    const B_gbl = [202, 580];
    const B_lr = [288, 580];
    const B_br12 = [415, 580];
    const B_br2r = [538, 580];

    // Left edge nodes
    const L_sky = [20, 195];
    const L_chest = [20, 338];
    const L_gl1 = [20, 372];
    const L_gl2 = [20, 468];
    const L_gbl = [20, 542];

    // Head, beak, wattle, neck nodes
    const H_top = [132, 62];
    const H_beak_top = [84, 118];
    const B_tip = [38, 192];
    const B_wattle = [68, 190];
    const H_wattle_top = [100, 172];
    const W_bot = [76, 268];
    const W_right = [106, 254];
    const H_neck_right = [152, 242];
    const H_sky_neck = [186, 98];
    const N_left = [46, 320];
    const P_neck_chest = [112, 298];
    const P_neck_back = [148, 272];

    // Feather fan spokes (outer O, mid M, inner I)
    const P_sky_f1 = [228, 72];
    const O0 = T_sky2;
    const O1 = T_f12;
    const O2 = T_f23;
    const O3 = [452, 62];
    const O4 = [516, 128];
    const O5 = R_f56;
    const O6 = R_f6g;

    const M0 = [222, 148];
    const M1 = [294, 140];
    const M2 = [350, 152];
    const M3 = [402, 180];
    const M4 = [446, 220];
    const M5 = [476, 266];
    const M6 = [492, 314];

    const I0 = [214, 224];
    const I1 = [278, 224];
    const I2 = [328, 232];
    const I3 = [368, 250];
    const I4 = [398, 276];
    const I5 = [420, 308];
    const I6 = [434, 342];

    // Back, wing, belly, chest nodes
    const P_bl_bm = [218, 274];
    const P_bm_br = [320, 278];
    const P_chest_wing = [114, 300];
    const P_wl_cv = [168, 394];
    const P_wl_wm = [204, 396];
    const P_wm_wr = [292, 368];
    const P_wo_top = [356, 308];
    const P_tt_top = [398, 348];
    const P_wr_wo = [328, 396];
    const P_wo_tt = [358, 412];
    const P_tt_r12 = [452, 372];
    const P_tt_r2 = [448, 386];
    const P_tt_grass = [432, 396];

    // Lower belly, legs, grass nodes
    const P_cv_bv = [174, 424];
    const P_bv_ll = [194, 458];
    const P_ll_gm = [226, 456];
    const P_gm_lr = [276, 444];
    const P_lr_br1 = [302, 434];

    const P_ll_toe = [132, 502];
    const P_ll_heel = [154, 514];
    const P_ll_mid = [206, 512];
    const P_gm_bl = [206, 526];
    const P_lr_ankle = [252, 508];
    const P_lr_rfoot = [304, 552];

    // Shared edge segments (each defined once!)
    // Outer frame edges
    const f_tl_tsky1 = sampleLine(TL, T_sky1);
    const f_tsky1_tsky2 = sampleLine(T_sky1, T_sky2);
    const f_tsky2_tf12 = sampleLine(T_sky2, T_f12);
    const f_tf12_tf23 = sampleLine(T_f12, T_f23);
    const f_tf23_tr = sampleLine(T_f23, TR);
    const f_tr_rsky = sampleLine(TR, R_sky);
    const f_rsky_rf56 = sampleLine(R_sky, R_f56);
    const f_rf56_rf6g = sampleLine(R_f56, R_f6g);
    const f_rf6g_rg12 = sampleLine(R_f6g, R_g12);
    const f_rg12_br = sampleLine(R_g12, BR);
    const f_br_bbr2r = sampleLine(BR, B_br2r);
    const f_bbr2r_bbr12 = sampleLine(B_br2r, B_br12);
    const f_bbr12_blr = sampleLine(B_br12, B_lr);
    const f_blr_bgbl = sampleLine(B_lr, B_gbl);
    const f_bgbl_bl = sampleLine(B_gbl, BL);
    const f_bl_lgbl = sampleLine(BL, L_gbl);
    const f_lgbl_lgl2 = sampleLine(L_gbl, L_gl2);
    const f_lgl2_lgl1 = sampleLine(L_gl2, L_gl1);
    const f_lgl1_lchest = sampleLine(L_gl1, L_chest);
    const f_lchest_lsky = sampleLine(L_chest, L_sky);
    const f_lsky_tl = sampleLine(L_sky, TL);

    // Sky & head/beak/wattle/neck edges
    const e_tsky1_htop = sampleQuad(T_sky1, [138, 42], H_top);
    const e_htop_hbt = sampleQuad(H_top, [104, 82], H_beak_top);
    const e_hbt_btip = sampleQuad(H_beak_top, [46, 134], B_tip);
    const e_btip_lsky = sampleLine(B_tip, L_sky);
    const e_btip_bwat = sampleLine(B_tip, B_wattle);
    const e_bwat_hwat = sampleQuad(B_wattle, [86, 186], H_wattle_top);
    const e_hwat_hbt = sampleQuad(H_wattle_top, [96, 144], H_beak_top);
    const e_bwat_wbot = sampleQuad(B_wattle, [58, 234], W_bot);
    const e_wbot_wright = sampleQuad(W_bot, [94, 272], W_right);
    const e_wright_hwat = sampleQuad(W_right, [120, 212], H_wattle_top);
    const e_wright_hnr = sampleQuad(W_right, [130, 248], H_neck_right);
    const e_hnr_hsn = sampleQuad(H_neck_right, [198, 168], H_sky_neck);
    const e_hsn_htop = sampleQuad(H_sky_neck, [166, 62], H_top);
    const e_hsn_pskyf1 = sampleLine(H_sky_neck, P_sky_f1);
    const e_pskyf1_tsky2 = sampleLine(P_sky_f1, T_sky2);

    const e_wbot_nleft = sampleQuad(W_bot, [58, 294], N_left);
    const e_nleft_lchest = sampleQuad(N_left, [30, 328], L_chest);
    const e_nleft_pnc = sampleQuad(N_left, [80, 314], P_neck_chest);
    const e_pnc_pnb = sampleLine(P_neck_chest, P_neck_back);
    const e_pnb_hnr = sampleLine(P_neck_back, H_neck_right);

    // Sky-neck & fan spokes
    const e_pskyf1_m0 = sampleLine(P_sky_f1, M0);
    const e_m0_i0 = sampleLine(M0, I0);
    const e_i0_pnb = sampleQuad(I0, [182, 248], P_neck_back);

    const e_o1_m1 = sampleLine(O1, M1);
    const e_m1_i1 = sampleLine(M1, I1);
    const e_o2_m2 = sampleLine(O2, M2);
    const e_m2_i2 = sampleLine(M2, I2);
    const e_o3_m3 = sampleLine(O3, M3);
    const e_m3_i3 = sampleLine(M3, I3);
    const e_o4_m4 = sampleLine(O4, M4);
    const e_m4_i4 = sampleLine(M4, I4);
    const e_o5_m5 = sampleLine(O5, M5);
    const e_m5_i5 = sampleLine(M5, I5);
    const e_o6_m6 = sampleLine(O6, M6);
    const e_m6_i6 = sampleLine(M6, I6);

    // Fan arcs
    const e_o2_o3 = sampleQuad(O2, [418, 36], O3);
    const e_o3_o4 = sampleQuad(O3, [488, 92], O4);
    const e_o4_rsky = sampleQuad(O4, [548, 138], R_sky);

    const e_m0_m1 = sampleQuad(M0, [258, 140], M1);
    const e_m1_m2 = sampleQuad(M1, [324, 144], M2);
    const e_m2_m3 = sampleQuad(M2, [378, 164], M3);
    const e_m3_m4 = sampleQuad(M3, [426, 198], M4);
    const e_m4_m5 = sampleQuad(M4, [464, 242], M5);
    const e_m5_m6 = sampleQuad(M5, [486, 290], M6);

    const e_i0_i1 = sampleQuad(I0, [246, 222], I1);
    const e_i1_i2 = sampleQuad(I1, [304, 226], I2);
    const e_i2_i3 = sampleQuad(I2, [350, 238], I3);
    const e_i3_i4 = sampleQuad(I3, [384, 262], I4);
    const e_i4_i5 = sampleQuad(I4, [410, 290], I5);
    const e_i5_i6 = sampleQuad(I5, [428, 324], I6);

    // Back, wing, chest, belly edges
    const e_i0_pblbm = sampleLine(I0, P_bl_bm);
    const e_i2_pbmbr = sampleLine(I2, P_bm_br);
    const e_pblbm_pbmbr = sampleQuad(P_bl_bm, [270, 272], P_bm_br);
    const e_pbmbr_pwotop = sampleQuad(P_bm_br, [340, 290], P_wo_top);
    const e_pwotop_ptttop = sampleQuad(P_wo_top, [380, 326], P_tt_top);
    const e_ptttop_i6 = sampleQuad(P_tt_top, [416, 344], I6);

    const e_pnc_pcw = sampleLine(P_neck_chest, P_chest_wing);
    const e_pcw_pblbm = sampleQuad(P_chest_wing, [164, 282], P_bl_bm);
    const e_pblbm_pwlwm = sampleQuad(P_bl_bm, [212, 336], P_wl_wm);
    const e_pwlwm_pwlcv = sampleLine(P_wl_wm, P_wl_cv);
    const e_pwlcv_pcw = sampleQuad(P_wl_cv, [120, 348], P_chest_wing);

    const e_pwlwm_pwmwr = sampleQuad(P_wl_wm, [254, 386], P_wm_wr);
    const e_pwmwr_pwotop = sampleQuad(P_wm_wr, [328, 344], P_wo_top);
    const e_pwotop_pwrwo = sampleQuad(P_wo_top, [348, 356], P_wr_wo);
    const e_pwrwo_pwlwm = sampleQuad(P_wr_wo, [266, 408], P_wl_wm);

    const e_ptttop_pwott = sampleQuad(P_tt_top, [384, 384], P_wo_tt);
    const e_pwott_pwrwo = sampleLine(P_wo_tt, P_wr_wo);

    const e_i6_pttr12 = sampleQuad(I6, [448, 356], P_tt_r12);
    const e_pttr12_pttr2 = sampleLine(P_tt_r12, P_tt_r2);
    const e_pttr2_pttgrass = sampleLine(P_tt_r2, P_tt_grass);
    const e_pttgrass_pwott = sampleQuad(P_tt_grass, [396, 412], P_wo_tt);

    const e_lgl1_pcvbv = sampleQuad(L_gl1, [94, 414], P_cv_bv);
    const e_pcvbv_pwlcv = sampleLine(P_cv_bv, P_wl_cv);
    const e_pcvbv_pbvll = sampleQuad(P_cv_bv, [184, 442], P_bv_ll);
    const e_pbvll_pllgm = sampleLine(P_bv_ll, P_ll_gm);
    const e_pllgm_pgmlr = sampleQuad(P_ll_gm, [252, 450], P_gm_lr);
    const e_pgmlr_plrbr1 = sampleLine(P_gm_lr, P_lr_br1);
    const e_plrbr1_pwott = sampleQuad(P_lr_br1, [332, 424], P_wo_tt);

    // Legs & grass edges
    const e_pbvll_plltoe = sampleQuad(P_bv_ll, [166, 480], P_ll_toe);
    const e_plltoe_lgl2 = sampleQuad(P_ll_toe, [74, 486], L_gl2);
    const e_plltoe_pllheel = sampleLine(P_ll_toe, P_ll_heel);
    const e_pllheel_lgbl = sampleQuad(P_ll_heel, [86, 532], L_gbl);
    const e_pllheel_pllmid = sampleQuad(P_ll_heel, [182, 518], P_ll_mid);
    const e_pllmid_pllgm = sampleQuad(P_ll_mid, [218, 484], P_ll_gm);

    const e_pllmid_pgmbl = sampleLine(P_ll_mid, P_gm_bl);
    const e_pgmbl_bgbl = sampleQuad(P_gm_bl, [198, 554], B_gbl);
    const e_pgmbl_plrankle = sampleQuad(P_gm_bl, [232, 518], P_lr_ankle);
    const e_plrankle_pgmlr = sampleQuad(P_lr_ankle, [264, 476], P_gm_lr);
    const e_plrbr1_plrrfoot = sampleQuad(P_lr_br1, [306, 492], P_lr_rfoot);
    const e_plrrfoot_blr = sampleLine(P_lr_rfoot, B_lr);

    const e_pttgrass_bbr12 = sampleQuad(P_tt_grass, [414, 488], B_br12);
    const e_pttr2_bbr2r = sampleQuad(P_tt_r2, [494, 486], B_br2r);
    const e_pttr12_rg12 = sampleQuad(P_tt_r12, [518, 398], R_g12);

    const regions = buildRegions([
      // 1-5: Blue Sky
      {
        id: "sky-tl",
        colorId: "blue",
        layout: "h",
        fontSize: 16,
        lx: 78,
        ly: 68,
        homework: { a: 4, op: "+", b: 1 },
        points: chain(f_tl_tsky1, e_tsky1_htop, e_htop_hbt, e_hbt_btip, e_btip_lsky, f_lsky_tl),
      },
      {
        id: "sky-tc",
        colorId: "blue",
        layout: "h",
        fontSize: 15,
        lx: 186,
        ly: 46,
        homework: { a: 3, op: "+", b: 2 },
        points: chain(
          f_tsky1_tsky2,
          rev(e_pskyf1_tsky2),
          rev(e_hsn_pskyf1),
          e_hsn_htop,
          rev(e_tsky1_htop)
        ),
      },
      {
        id: "sky-left",
        colorId: "blue",
        layout: "v",
        fontSize: 15,
        lx: 40,
        ly: 254,
        homework: { a: 1, op: "+", b: 1 },
        points: chain(
          rev(e_btip_lsky),
          e_btip_bwat,
          e_bwat_wbot,
          e_wbot_nleft,
          e_nleft_lchest,
          f_lchest_lsky
        ),
      },
      {
        id: "sky-neck",
        colorId: "blue",
        layout: "v",
        fontSize: 14,
        lx: 194,
        ly: 168,
        homework: { a: 9, op: "+", b: 6 },
        points: chain(
          e_hsn_pskyf1,
          e_pskyf1_m0,
          e_m0_i0,
          e_i0_pnb,
          e_pnb_hnr,
          e_hnr_hsn
        ),
      },
      {
        id: "sky-tr",
        colorId: "blue",
        layout: "h",
        fontSize: 16,
        lx: 516,
        ly: 64,
        homework: { a: 8, op: "+", b: 7 },
        points: chain(
          f_tf23_tr,
          f_tr_rsky,
          rev(e_o4_rsky),
          rev(e_o3_o4),
          rev(e_o2_o3)
        ),
      },

      // 6-9: Head, Beak, Wattle, Lower Neck
      {
        id: "beak",
        colorId: "orange",
        layout: "v",
        fontSize: 14,
        lx: 72,
        ly: 158,
        homework: { a: 4, op: "+", b: 4 },
        points: chain(e_hbt_btip, e_btip_bwat, e_bwat_hwat, e_hwat_hbt),
      },
      {
        id: "head",
        colorId: "yellow",
        layout: "v",
        fontSize: 16,
        lx: 142,
        ly: 166,
        homework: { a: 5, op: "+", b: 5 },
        points: chain(
          e_htop_hbt,
          rev(e_hwat_hbt),
          rev(e_wright_hwat),
          e_wright_hnr,
          e_hnr_hsn,
          e_hsn_htop
        ),
      },
      {
        id: "wattle",
        colorId: "red",
        layout: "v",
        fontSize: 14,
        lx: 90,
        ly: 222,
        homework: { a: 8, op: "+", b: 9 },
        points: chain(e_bwat_wbot, e_wbot_wright, e_wright_hwat, rev(e_bwat_hwat)),
      },
      {
        id: "neck-low",
        colorId: "yellow",
        layout: "v",
        fontSize: 14,
        lx: 96,
        ly: 282,
        homework: { a: 6, op: "+", b: 6 },
        points: chain(
          e_wbot_nleft,
          e_nleft_pnc,
          e_pnc_pnb,
          e_pnb_hnr,
          rev(e_wright_hnr),
          rev(e_wbot_wright)
        ),
      },

      // 10-15: 6 Outer Yellow Tail Feathers
      {
        id: "f-out-1",
        colorId: "yellow",
        layout: "v",
        fontSize: 16,
        lx: 266,
        ly: 84,
        homework: { a: 7, op: "+", b: 5 },
        points: chain(f_tsky2_tf12, e_o1_m1, rev(e_m0_m1), rev(e_pskyf1_m0), e_pskyf1_tsky2),
      },
      {
        id: "f-out-2",
        colorId: "yellow",
        layout: "v",
        fontSize: 16,
        lx: 334,
        ly: 82,
        homework: { a: 3, op: "+", b: 7 },
        points: chain(f_tf12_tf23, e_o2_m2, rev(e_m1_m2), rev(e_o1_m1)),
      },
      {
        id: "f-out-3",
        colorId: "yellow",
        layout: "v",
        fontSize: 16,
        lx: 396,
        ly: 102,
        homework: { a: 8, op: "+", b: 4 },
        points: chain(e_o2_o3, e_o3_m3, rev(e_m2_m3), rev(e_o2_m2)),
      },
      {
        id: "f-out-4",
        colorId: "yellow",
        layout: "v",
        fontSize: 16,
        lx: 454,
        ly: 144,
        homework: { a: 9, op: "+", b: 3 },
        points: chain(e_o3_o4, e_o4_m4, rev(e_m3_m4), rev(e_o3_m3)),
      },
      {
        id: "f-out-5",
        colorId: "yellow",
        layout: "v",
        fontSize: 16,
        lx: 516,
        ly: 196,
        homework: { a: 8, op: "+", b: 2 },
        points: chain(e_o4_rsky, f_rsky_rf56, e_o5_m5, rev(e_m4_m5), rev(e_o4_m4)),
      },
      {
        id: "f-out-6",
        colorId: "yellow",
        layout: "v",
        fontSize: 16,
        lx: 532,
        ly: 274,
        homework: { a: 9, op: "+", b: 1 },
        points: chain(f_rf56_rf6g, e_o6_m6, rev(e_m5_m6), rev(e_o5_m5)),
      },

      // 16-21: 6 Inner Brown Tail Feathers
      {
        id: "f-in-1",
        colorId: "brown",
        layout: "v",
        fontSize: 15,
        lx: 252,
        ly: 184,
        homework: { a: 8, op: "+", b: 1 },
        points: chain(e_m0_m1, e_m1_i1, rev(e_i0_i1), rev(e_m0_i0)),
      },
      {
        id: "f-in-2",
        colorId: "brown",
        layout: "v",
        fontSize: 15,
        lx: 312,
        ly: 184,
        homework: { a: 7, op: "+", b: 7 },
        points: chain(e_m1_m2, e_m2_i2, rev(e_i1_i2), rev(e_m1_i1)),
      },
      {
        id: "f-in-3",
        colorId: "brown",
        layout: "v",
        fontSize: 15,
        lx: 362,
        ly: 200,
        homework: { a: 3, op: "+", b: 6 },
        points: chain(e_m2_m3, e_m3_i3, rev(e_i2_i3), rev(e_m2_i2)),
      },
      {
        id: "f-in-4",
        colorId: "brown",
        layout: "v",
        fontSize: 15,
        lx: 404,
        ly: 230,
        homework: { a: 6, op: "+", b: 8 },
        points: chain(e_m3_m4, e_m4_i4, rev(e_i3_i4), rev(e_m3_i3)),
      },
      {
        id: "f-in-5",
        colorId: "brown",
        layout: "v",
        fontSize: 15,
        lx: 438,
        ly: 266,
        homework: { a: 5, op: "+", b: 4 },
        points: chain(e_m4_m5, e_m5_i5, rev(e_i4_i5), rev(e_m4_i4)),
      },
      {
        id: "f-in-6",
        colorId: "brown",
        layout: "v",
        fontSize: 15,
        lx: 456,
        ly: 306,
        homework: { a: 9, op: "+", b: 5 },
        points: chain(e_m5_m6, e_m6_i6, rev(e_i5_i6), rev(e_m5_i5)),
      },

      // 22-24: 3 Upper-Back Violet Bands
      {
        id: "back-left",
        colorId: "violet",
        layout: "h",
        fontSize: 13.5,
        lx: 184,
        ly: 268,
        homework: { a: 5, op: "+", b: 2 },
        points: chain(rev(e_i0_pnb), e_i0_pblbm, rev(e_pcw_pblbm), rev(e_pnc_pcw), e_pnc_pnb),
      },
      {
        id: "back-mid",
        colorId: "violet",
        layout: "h",
        fontSize: 15,
        lx: 270,
        ly: 250,
        homework: { a: 3, op: "+", b: 4 },
        points: chain(e_i0_i1, e_i1_i2, e_i2_pbmbr, rev(e_pblbm_pbmbr), rev(e_i0_pblbm)),
      },
      {
        id: "back-right",
        colorId: "violet",
        layout: "v",
        fontSize: 15,
        lx: 384,
        ly: 300,
        homework: { a: 9, op: "+", b: 9 },
        points: chain(
          e_i2_i3,
          e_i3_i4,
          e_i4_i5,
          e_i5_i6,
          rev(e_ptttop_i6),
          rev(e_pwotop_ptttop),
          rev(e_pbmbr_pwotop),
          rev(e_i2_pbmbr)
        ),
      },

      // 25-29: Wing & Body
      {
        id: "wing-left",
        colorId: "brown",
        layout: "h",
        fontSize: 16,
        lx: 166,
        ly: 344,
        homework: { a: 2, op: "+", b: 7 },
        points: chain(e_pcw_pblbm, e_pblbm_pwlwm, e_pwlwm_pwlcv, e_pwlcv_pcw),
      },
      {
        id: "wing-mid",
        colorId: "brown",
        layout: "h",
        fontSize: 16,
        lx: 268,
        ly: 332,
        homework: { a: 4, op: "+", b: 9 },
        points: chain(
          e_pblbm_pbmbr,
          e_pbmbr_pwotop,
          rev(e_pwmwr_pwotop),
          rev(e_pwlwm_pwmwr),
          rev(e_pblbm_pwlwm)
        ),
      },
      {
        id: "wing-red",
        colorId: "red",
        layout: "h",
        fontSize: 16,
        lx: 288,
        ly: 384,
        homework: { a: 2, op: "+", b: 1 },
        points: chain(e_pwlwm_pwmwr, e_pwmwr_pwotop, e_pwotop_pwrwo, e_pwrwo_pwlwm),
      },
      {
        id: "wing-orange",
        colorId: "orange",
        layout: "v",
        fontSize: 15,
        lx: 364,
        ly: 362,
        homework: { a: 5, op: "+", b: 3 },
        points: chain(e_pwotop_ptttop, e_ptttop_pwott, e_pwott_pwrwo, rev(e_pwotop_pwrwo)),
      },
      {
        id: "tail-tip",
        colorId: "yellow",
        layout: "v",
        fontSize: 15,
        lx: 412,
        ly: 378,
        homework: { a: 6, op: "+", b: 4 },
        points: chain(
          e_ptttop_i6,
          e_i6_pttr12,
          e_pttr12_pttr2,
          e_pttr2_pttgrass,
          e_pttgrass_pwott,
          rev(e_ptttop_pwott)
        ),
      },

      // 30-31: Lower Chest & Belly (Violet)
      {
        id: "chest-violet",
        colorId: "violet",
        layout: "h",
        fontSize: 16,
        lx: 102,
        ly: 364,
        homework: { a: 6, op: "+", b: 1 },
        points: chain(
          e_nleft_pnc,
          e_pnc_pcw,
          rev(e_pwlcv_pcw),
          rev(e_pcvbv_pwlcv),
          rev(e_lgl1_pcvbv),
          f_lgl1_lchest,
          rev(e_nleft_lchest)
        ),
      },
      {
        id: "belly-violet",
        colorId: "violet",
        layout: "h",
        fontSize: 16,
        lx: 248,
        ly: 428,
        homework: { a: 9, op: "+", b: 7 },
        points: chain(
          rev(e_pwlwm_pwlcv),
          rev(e_pwrwo_pwlwm),
          rev(e_pwott_pwrwo),
          rev(e_plrbr1_pwott),
          rev(e_pgmlr_plrbr1),
          rev(e_pllgm_pgmlr),
          rev(e_pbvll_pllgm),
          rev(e_pcvbv_pbvll),
          e_pcvbv_pwlcv
        ),
      },

      // 32-33: Legs (Orange)
      {
        id: "leg-left",
        colorId: "orange",
        layout: "h",
        fontSize: 15,
        lx: 184,
        ly: 488,
        homework: { a: 6, op: "+", b: 2 },
        points: chain(
          e_pbvll_pllgm,
          rev(e_pllmid_pllgm),
          rev(e_pllheel_pllmid),
          rev(e_plltoe_pllheel),
          rev(e_pbvll_plltoe)
        ),
      },
      {
        id: "leg-right",
        colorId: "orange",
        layout: "h",
        fontSize: 15,
        lx: 262,
        ly: 544,
        homework: { a: 1, op: "+", b: 7 },
        points: chain(
          e_pgmlr_plrbr1,
          e_plrbr1_plrrfoot,
          e_plrrfoot_blr,
          f_blr_bgbl,
          rev(e_pgmbl_bgbl),
          e_pgmbl_plrankle,
          e_plrankle_pgmlr
        ),
      },

      // 34-41: 8 Green Grass Regions
      {
        id: "grass-l1",
        colorId: "green",
        layout: "h",
        fontSize: 16,
        lx: 96,
        ly: 444,
        homework: { a: 4, op: "+", b: 2 },
        points: chain(
          e_lgl1_pcvbv,
          e_pcvbv_pbvll,
          e_pbvll_plltoe,
          e_plltoe_lgl2,
          f_lgl2_lgl1
        ),
      },
      {
        id: "grass-l2",
        colorId: "green",
        layout: "h",
        fontSize: 16,
        lx: 84,
        ly: 508,
        homework: { a: 5, op: "+", b: 6 },
        points: chain(
          rev(e_plltoe_lgl2),
          e_plltoe_pllheel,
          e_pllheel_lgbl,
          f_lgbl_lgl2
        ),
      },
      {
        id: "grass-bl",
        colorId: "green",
        layout: "h",
        fontSize: 16,
        lx: 126,
        ly: 552,
        homework: { a: 3, op: "+", b: 1 },
        points: chain(
          rev(e_pllheel_lgbl),
          e_pllheel_pllmid,
          e_pllmid_pgmbl,
          e_pgmbl_bgbl,
          f_bgbl_bl,
          f_bl_lgbl
        ),
      },
      {
        id: "grass-mid",
        colorId: "green",
        layout: "h",
        fontSize: 13.5,
        lx: 238,
        ly: 486,
        homework: { a: 4, op: "+", b: 7 },
        points: chain(
          e_pllgm_pgmlr,
          rev(e_plrankle_pgmlr),
          rev(e_pgmbl_plrankle),
          rev(e_pllmid_pgmbl),
          e_pllmid_pllgm
        ),
      },
      {
        id: "grass-br1",
        colorId: "green",
        layout: "v",
        fontSize: 16,
        lx: 362,
        ly: 496,
        homework: { a: 9, op: "+", b: 2 },
        points: chain(
          e_plrbr1_pwott,
          rev(e_pttgrass_pwott),
          e_pttgrass_bbr12,
          f_bbr12_blr,
          rev(e_plrrfoot_blr),
          rev(e_plrbr1_plrrfoot)
        ),
      },
      {
        id: "grass-br2",
        colorId: "green",
        layout: "v",
        fontSize: 16,
        lx: 472,
        ly: 506,
        homework: { a: 8, op: "+", b: 3 },
        points: chain(
          rev(e_pttr2_pttgrass),
          e_pttr2_bbr2r,
          f_bbr2r_bbr12,
          rev(e_pttgrass_bbr12)
        ),
      },
      {
        id: "grass-r2",
        colorId: "green",
        layout: "v",
        fontSize: 16,
        lx: 534,
        ly: 488,
        homework: { a: 2, op: "+", b: 2 },
        points: chain(
          e_pttr12_rg12,
          f_rg12_br,
          f_br_bbr2r,
          rev(e_pttr2_bbr2r),
          rev(e_pttr12_pttr2)
        ),
      },
      {
        id: "grass-r1",
        colorId: "green",
        layout: "v",
        fontSize: 16,
        lx: 520,
        ly: 366,
        homework: { a: 3, op: "+", b: 3 },
        points: chain(
          rev(e_m6_i6),
          rev(e_o6_m6),
          f_rf6g_rg12,
          rev(e_pttr12_rg12),
          rev(e_i6_pttr12)
        ),
      },
    ]);

    // Fix belly-violet chain cleanly (avoid filter artifact)
    const belly = regions.find((r) => r.id === "belly-violet");
    belly.points = chain(
      rev(e_pwlwm_pwlcv),
      rev(e_pwrwo_pwlwm),
      rev(e_pwott_pwrwo),
      rev(e_plrbr1_pwott),
      rev(e_pgmlr_plrbr1),
      rev(e_pllgm_pgmlr),
      rev(e_pbvll_pllgm),
      rev(e_pcvbv_pbvll),
      e_pcvbv_pwlcv
    );
    belly.d = pointsToPath(belly.points);

    return {
      id: "turkey",
      title: "Autumn Turkey",
      subtitle: "41 stained-glass spaces from the classic worksheet",
      supportsHomework: true,
      decorations: [
        // Turkey eye inside head
        { type: "circle", cx: 122, cy: 112, r: 6.5, fill: "#2b2119" },
        { type: "circle", cx: 120, cy: 110, r: 2, fill: "#fffdf6" },
      ],
      regions,
    };
  }

  // =========================================================================
  // PICTURE 2: GARDEN BUTTERFLY (25 regions, all 7 colors)
  // =========================================================================
  function buildButterflyPicture() {
    const TL = [20, 20];
    const TR = [580, 20];
    const BR = [580, 580];
    const BL = [20, 580];

    // Top border
    const T_l = [220, 20];
    const T_r = [380, 20];
    // Right border
    const R_u = [580, 260];
    const R_m = [580, 355];
    const R_g = [580, 445];
    // Bottom border
    const B_1 = [145, 580];
    const B_2 = [255, 580];
    const B_3 = [345, 580];
    const B_4 = [455, 580];
    // Left border
    const L_u = [20, 260];
    const L_m = [20, 355];
    const L_g = [20, 445];

    // Butterfly body spine nodes (center x = 300)
    const H_top = [300, 118];
    const H_l = [274, 152];
    const H_r = [326, 152];
    const H_bot = [300, 184];

    const Th_l = [272, 232];
    const Th_r = [328, 232];
    const Th_bot = [300, 286];

    const Ab_l = [278, 368];
    const Ab_r = [322, 368];
    const Ab_bot = [300, 456];

    // Upper wing outer corners
    const UW_l_top = [92, 92];
    const UW_l_tip = [62, 188];
    const UW_l_mid = [122, 286];
    const UW_l_in = [212, 294];

    const UW_r_top = [508, 92];
    const UW_r_tip = [538, 188];
    const UW_r_mid = [478, 286];
    const UW_r_in = [388, 294];

    // Upper wing inner spot nodes
    const US_l_a = [174, 146];
    const US_l_b = [234, 212];
    const US_r_a = [426, 146];
    const US_r_b = [366, 212];

    // Lower wing nodes
    const LW_l_out = [104, 382];
    const LW_l_bot = [168, 456];
    const LW_l_in = [248, 434];

    const LW_r_out = [496, 382];
    const LW_r_bot = [432, 456];
    const LW_r_in = [352, 434];

    // Lower wing gem nodes
    const LG_l_a = [166, 344];
    const LG_l_b = [228, 382];
    const LG_r_a = [434, 344];
    const LG_r_b = [372, 382];

    // Frame segments
    const f_tl_tl = sampleLine(TL, T_l);
    const f_tl_tr = sampleLine(T_l, T_r);
    const f_tr_tr = sampleLine(T_r, TR);
    const f_tr_ru = sampleLine(TR, R_u);
    const f_ru_rm = sampleLine(R_u, R_m);
    const f_rm_rg = sampleLine(R_m, R_g);
    const f_rg_br = sampleLine(R_g, BR);
    const f_br_b4 = sampleLine(BR, B_4);
    const f_b4_b3 = sampleLine(B_4, B_3);
    const f_b3_b2 = sampleLine(B_3, B_2);
    const f_b2_b1 = sampleLine(B_2, B_1);
    const f_b1_bl = sampleLine(B_1, BL);
    const f_bl_lg = sampleLine(BL, L_g);
    const f_lg_lm = sampleLine(L_g, L_m);
    const f_lm_lu = sampleLine(L_m, L_u);
    const f_lu_tl = sampleLine(L_u, TL);

    // Sky & head top connections
    const e_tl_hl = sampleQuad(T_l, [252, 84], H_l);
    const e_hl_htop = sampleQuad(H_l, [278, 122], H_top);
    const e_htop_hr = sampleQuad(H_top, [322, 122], H_r);
    const e_hr_tr = sampleQuad(H_r, [348, 84], T_r);
    const e_hl_hbot = sampleQuad(H_l, [276, 176], H_bot);
    const e_hbot_hr = sampleQuad(H_bot, [324, 176], H_r);

    // Body edges
    const e_hl_thl = sampleQuad(H_l, [264, 192], Th_l);
    const e_thl_thbot = sampleQuad(Th_l, [274, 266], Th_bot);
    const e_thbot_thr = sampleQuad(Th_bot, [326, 266], Th_r);
    const e_thr_hr = sampleQuad(Th_r, [336, 192], H_r);

    const e_thbot_abl = sampleQuad(Th_bot, [278, 320], Ab_l);
    const e_abl_abbot = sampleQuad(Ab_l, [282, 424], Ab_bot);
    const e_abbot_abr = sampleQuad(Ab_bot, [318, 424], Ab_r);
    const e_abr_thbot = sampleQuad(Ab_r, [322, 320], Th_bot);

    // Upper Left Wing
    const e_hl_uwlt = sampleQuad(H_l, [188, 72], UW_l_top);
    const e_uwlt_uwltip = sampleQuad(UW_l_top, [58, 126], UW_l_tip);
    const e_uwltip_uwlmid = sampleQuad(UW_l_tip, [72, 250], UW_l_mid);
    const e_uwlmid_uwlin = sampleLine(UW_l_mid, UW_l_in);
    const e_uwlin_thbot = sampleQuad(UW_l_in, [258, 294], Th_bot);

    const e_uwlt_usla = sampleLine(UW_l_top, US_l_a);
    const e_usla_uwltip = sampleQuad(US_l_a, [120, 176], UW_l_tip);
    const e_usla_uslb = sampleQuad(US_l_a, [224, 152], US_l_b);
    const e_uslb_uwlmid = sampleQuad(US_l_b, [164, 242], UW_l_mid);
    const e_usla_uwlmid = sampleQuad(US_l_a, [146, 212], UW_l_mid);
    const e_uslb_thl = sampleLine(US_l_b, Th_l);

    // Upper Right Wing (mirrored)
    const e_hr_uwrt = sampleQuad(H_r, [412, 72], UW_r_top);
    const e_uwrt_uwrtip = sampleQuad(UW_r_top, [542, 126], UW_r_tip);
    const e_uwrtip_uwrmid = sampleQuad(UW_r_tip, [528, 250], UW_r_mid);
    const e_uwrmid_uwrin = sampleLine(UW_r_mid, UW_r_in);
    const e_uwrin_thbot = sampleQuad(UW_r_in, [342, 294], Th_bot);

    const e_uwrt_usra = sampleLine(UW_r_top, US_r_a);
    const e_usra_uwrtip = sampleQuad(US_r_a, [480, 176], UW_r_tip);
    const e_usra_usrb = sampleQuad(US_r_a, [376, 152], US_r_b);
    const e_usrb_uwrmid = sampleQuad(US_r_b, [436, 242], UW_r_mid);
    const e_usra_uwrmid = sampleQuad(US_r_a, [454, 212], UW_r_mid);
    const e_usrb_thr = sampleLine(US_r_b, Th_r);

    // Sky left/right edges
    const e_uwltip_lu = sampleLine(UW_l_tip, L_u);
    const e_uwrmid_rm = sampleLine(UW_r_mid, R_m);
    const e_uwlmid_lm = sampleLine(UW_l_mid, L_m);
    const e_uwrtip_ru = sampleLine(UW_r_tip, R_u);

    // Lower Left Wing
    const e_uwlin_lwlout = sampleQuad(UW_l_in, [132, 310], LW_l_out);
    const e_lwlout_lwlbot = sampleQuad(LW_l_out, [110, 444], LW_l_bot);
    const e_lwlbot_lwlin = sampleQuad(LW_l_bot, [218, 466], LW_l_in);
    const e_lwlin_abbot = sampleQuad(LW_l_in, [274, 446], Ab_bot);

    const e_uwlin_lgla = sampleLine(UW_l_in, LG_l_a);
    const e_lgla_lglbb = sampleQuad(LG_l_a, [186, 382], LG_l_b);
    const e_lglbb_abl = sampleLine(LG_l_b, Ab_l);
    const e_lgla_lwlout = sampleLine(LG_l_a, LW_l_out);
    const e_lglbb_lwlbot = sampleLine(LG_l_b, LW_l_bot);
    const e_lgla_lwlbot = sampleQuad(LG_l_a, [160, 404], LW_l_bot);

    // Lower Right Wing
    const e_uwrin_lwrout = sampleQuad(UW_r_in, [468, 310], LW_r_out);
    const e_lwrout_lwrbot = sampleQuad(LW_r_out, [490, 444], LW_r_bot);
    const e_lwrbot_lwrin = sampleQuad(LW_r_bot, [382, 466], LW_r_in);
    const e_lwrin_abbot = sampleQuad(LW_r_in, [326, 446], Ab_bot);

    const e_uwrin_lgra = sampleLine(UW_r_in, LG_r_a);
    const e_lgra_lgrb = sampleQuad(LG_r_a, [414, 382], LG_r_b);
    const e_lgrb_abr = sampleLine(LG_r_b, Ab_r);
    const e_lgra_lwrout = sampleLine(LG_r_a, LW_r_out);
    const e_lgrb_lwrbot = sampleLine(LG_r_b, LW_r_bot);
    const e_lgra_lwrbot = sampleQuad(LG_r_a, [440, 404], LW_r_bot);

    // Meadow / sky seams
    const e_lwlout_lg = sampleLine(LW_l_out, L_g);
    const e_lwlbot_b1 = sampleLine(LW_l_bot, B_1);
    const e_lwlin_b2 = sampleLine(LW_l_in, B_2);
    const e_lwrin_b3 = sampleLine(LW_r_in, B_3);
    const e_lwrbot_b4 = sampleLine(LW_r_bot, B_4);
    const e_lwrout_rg = sampleLine(LW_r_out, R_g);

    const bfRegions = buildRegions([
      // 5 Blue Sky Panels
      {
        id: "sky-tl",
        colorId: "blue",
        layout: "h",
        fontSize: 16,
        lx: 90,
        ly: 62,
        points: chain(f_tl_tl, e_tl_hl, e_hl_uwlt, e_uwlt_uwltip, e_uwltip_lu, f_lu_tl),
      },
      {
        id: "sky-tc",
        colorId: "blue",
        layout: "h",
        fontSize: 16,
        lx: 300,
        ly: 62,
        points: chain(f_tl_tr, rev(e_hr_tr), rev(e_htop_hr), rev(e_hl_htop), rev(e_tl_hl)),
      },
      {
        id: "sky-tr",
        colorId: "blue",
        layout: "h",
        fontSize: 16,
        lx: 510,
        ly: 62,
        points: chain(f_tr_tr, f_tr_ru, rev(e_uwrtip_ru), rev(e_uwrt_uwrtip), rev(e_hr_uwrt), e_hr_tr),
      },
      {
        id: "sky-l",
        colorId: "blue",
        layout: "v",
        fontSize: 15,
        lx: 62,
        ly: 316,
        points: chain(
          rev(e_uwltip_lu),
          e_uwltip_uwlmid,
          e_uwlmid_uwlin,
          e_uwlin_lwlout,
          e_lwlout_lg,
          f_lg_lm,
          f_lm_lu
        ),
      },
      {
        id: "sky-r",
        colorId: "blue",
        layout: "v",
        fontSize: 15,
        lx: 538,
        ly: 316,
        points: chain(
          e_uwrtip_ru,
          f_ru_rm,
          f_rm_rg,
          rev(e_lwrout_rg),
          rev(e_uwrin_lwrout),
          rev(e_uwrmid_uwrin),
          rev(e_uwrtip_uwrmid)
        ),
      },

      // 3 Brown Body Parts
      {
        id: "bf-head",
        colorId: "brown",
        layout: "v",
        fontSize: 12.5,
        lx: 300,
        ly: 152,
        points: chain(e_hl_htop, e_htop_hr, rev(e_hbot_hr), rev(e_hl_hbot)),
      },
      {
        id: "bf-thorax",
        colorId: "brown",
        layout: "v",
        fontSize: 14,
        lx: 300,
        ly: 232,
        points: chain(e_hl_hbot, e_hbot_hr, rev(e_thr_hr), rev(e_thbot_thr), rev(e_thl_thbot), rev(e_hl_thl)),
      },
      {
        id: "bf-abdomen",
        colorId: "brown",
        layout: "v",
        fontSize: 14,
        lx: 300,
        ly: 374,
        points: chain(e_thbot_abl, e_abl_abbot, e_abbot_abr, e_abr_thbot),
      },

      // Upper Left Wing (4 regions)
      {
        id: "uw-l-tip",
        colorId: "red",
        layout: "h",
        fontSize: 15,
        lx: 118,
        ly: 136,
        points: chain(e_uwlt_uwltip, rev(e_usla_uwltip), rev(e_uwlt_usla)),
      },
      {
        id: "uw-l-main",
        colorId: "orange",
        layout: "h",
        fontSize: 16,
        lx: 204,
        ly: 142,
        points: chain(e_hl_uwlt, e_uwlt_usla, e_usla_uslb, e_uslb_thl, rev(e_hl_thl)),
      },
      {
        id: "uw-l-outer",
        colorId: "yellow",
        layout: "h",
        fontSize: 15,
        lx: 120,
        ly: 222,
        points: chain(e_uwltip_uwlmid, rev(e_usla_uwlmid), e_usla_uwltip),
      },
      {
        id: "uw-l-mid",
        colorId: "orange",
        layout: "h",
        fontSize: 13.5,
        lx: 190,
        ly: 196,
        points: chain(e_usla_uslb, e_uslb_uwlmid, rev(e_usla_uwlmid)),
      },
      {
        id: "uw-l-base",
        colorId: "yellow",
        layout: "h",
        fontSize: 15,
        lx: 216,
        ly: 266,
        points: chain(e_uslb_thl, e_thl_thbot, rev(e_uwlin_thbot), rev(e_uwlmid_uwlin), rev(e_uslb_uwlmid)),
      },

      // Upper Right Wing (5 regions, mirrored)
      {
        id: "uw-r-tip",
        colorId: "red",
        layout: "h",
        fontSize: 15,
        lx: 482,
        ly: 136,
        points: chain(e_uwrt_uwrtip, rev(e_usra_uwrtip), rev(e_uwrt_usra)),
      },
      {
        id: "uw-r-main",
        colorId: "orange",
        layout: "h",
        fontSize: 16,
        lx: 396,
        ly: 142,
        points: chain(e_hr_uwrt, e_uwrt_usra, e_usra_usrb, e_usrb_thr, e_thr_hr),
      },
      {
        id: "uw-r-outer",
        colorId: "yellow",
        layout: "h",
        fontSize: 15,
        lx: 480,
        ly: 222,
        points: chain(e_uwrtip_uwrmid, rev(e_usra_uwrmid), e_usra_uwrtip),
      },
      {
        id: "uw-r-mid",
        colorId: "orange",
        layout: "h",
        fontSize: 13.5,
        lx: 410,
        ly: 196,
        points: chain(e_usra_usrb, e_usrb_uwrmid, rev(e_usra_uwrmid)),
      },
      {
        id: "uw-r-base",
        colorId: "yellow",
        layout: "h",
        fontSize: 15,
        lx: 384,
        ly: 266,
        points: chain(e_usrb_thr, rev(e_thbot_thr), rev(e_uwrin_thbot), rev(e_uwrmid_uwrin), rev(e_usrb_uwrmid)),
      },

      // Lower Left Wing (3 regions: Violet main, Yellow gem, Red rim)
      {
        id: "lw-l-main",
        colorId: "violet",
        layout: "h",
        fontSize: 15,
        lx: 236,
        ly: 336,
        points: chain(
          e_uwlin_thbot,
          e_thbot_abl,
          rev(e_lglbb_abl),
          rev(e_lgla_lglbb),
          rev(e_uwlin_lgla)
        ),
      },
      {
        id: "lw-l-rim",
        colorId: "red",
        layout: "h",
        fontSize: 13.5,
        lx: 134,
        ly: 380,
        points: chain(
          e_uwlin_lwlout,
          e_lwlout_lwlbot,
          rev(e_lgla_lwlbot),
          rev(e_uwlin_lgla)
        ),
      },
      {
        id: "lw-l-gem",
        colorId: "yellow",
        layout: "h",
        fontSize: 15,
        lx: 218,
        ly: 412,
        points: chain(
          e_lgla_lglbb,
          e_lglbb_abl,
          e_abl_abbot,
          rev(e_lwlin_abbot),
          rev(e_lwlbot_lwlin),
          rev(e_lgla_lwlbot)
        ),
      },

      // Lower Right Wing (3 regions: Violet main, Yellow gem, Red rim)
      {
        id: "lw-r-main",
        colorId: "violet",
        layout: "h",
        fontSize: 15,
        lx: 364,
        ly: 336,
        points: chain(
          e_uwrin_thbot,
          rev(e_abr_thbot),
          rev(e_lgrb_abr),
          rev(e_lgra_lgrb),
          rev(e_uwrin_lgra)
        ),
      },
      {
        id: "lw-r-rim",
        colorId: "red",
        layout: "h",
        fontSize: 13.5,
        lx: 466,
        ly: 380,
        points: chain(
          e_uwrin_lwrout,
          e_lwrout_lwrbot,
          rev(e_lgra_lwrbot),
          rev(e_uwrin_lgra)
        ),
      },
      {
        id: "lw-r-gem",
        colorId: "yellow",
        layout: "h",
        fontSize: 15,
        lx: 382,
        ly: 412,
        points: chain(
          e_lgra_lgrb,
          e_lgrb_abr,
          rev(e_abbot_abr),
          rev(e_lwrin_abbot),
          rev(e_lwrbot_lwrin),
          rev(e_lgra_lwrbot)
        ),
      },

      // 5 Green Meadow Panels at bottom
      {
        id: "meadow-l",
        colorId: "green",
        layout: "h",
        fontSize: 16,
        lx: 84,
        ly: 514,
        points: chain(rev(e_lwlout_lg), e_lwlout_lwlbot, e_lwlbot_b1, f_b1_bl, f_bl_lg),
      },
      {
        id: "meadow-cl",
        colorId: "green",
        layout: "h",
        fontSize: 16,
        lx: 204,
        ly: 522,
        points: chain(rev(e_lwlbot_b1), e_lwlbot_lwlin, e_lwlin_b2, f_b2_b1),
      },
      {
        id: "meadow-c",
        colorId: "green",
        layout: "h",
        fontSize: 16,
        lx: 300,
        ly: 522,
        points: chain(rev(e_lwlin_b2), e_lwlin_abbot, rev(e_lwrin_abbot), e_lwrin_b3, f_b3_b2),
      },
      {
        id: "meadow-cr",
        colorId: "green",
        layout: "h",
        fontSize: 16,
        lx: 396,
        ly: 522,
        points: chain(rev(e_lwrin_b3), rev(e_lwrbot_lwrin), e_lwrbot_b4, f_b4_b3),
      },
      {
        id: "meadow-r",
        colorId: "green",
        layout: "h",
        fontSize: 16,
        lx: 516,
        ly: 514,
        points: chain(rev(e_lwrbot_b4), rev(e_lwrout_lwrbot), e_lwrout_rg, f_rg_br, f_br_b4),
      },
    ]);

    return {
      id: "butterfly",
      title: "Garden Butterfly",
      subtitle: "29 stained-glass wing and meadow panels",
      supportsHomework: false,
      decorations: [
        // Antennae
        { type: "path", d: "M286,122 Q264,74 238,66", stroke: "#2b2119", strokeWidth: 3.5 },
        { type: "circle", cx: 236, cy: 66, r: 4.5, fill: "#2b2119" },
        { type: "path", d: "M314,122 Q336,74 362,66", stroke: "#2b2119", strokeWidth: 3.5 },
        { type: "circle", cx: 364, cy: 66, r: 4.5, fill: "#2b2119" },
      ],
      regions: bfRegions,
    };
  }

  // =========================================================================
  // PICTURE 3: SPACE ROCKET (24 regions, all 7 colors)
  // =========================================================================
  function buildRocketPicture() {
    const TL = [20, 20];
    const TR = [580, 20];
    const BR = [580, 580];
    const BL = [20, 580];

    const T_1 = [200, 20];
    const T_2 = [400, 20];
    const R_1 = [580, 210];
    const R_2 = [580, 440];
    const B_1 = [165, 580];
    const B_2 = [300, 580];
    const B_3 = [435, 580];
    const L_1 = [20, 210];
    const L_2 = [20, 440];

    // Rocket spine & hull
    const N_tip = [300, 58];
    const N_l = [242, 154];
    const N_r = [358, 154];

    const H1_l = [232, 238];
    const H1_r = [368, 238];
    const H2_l = [232, 326];
    const H2_r = [368, 326];
    const H3_l = [248, 386];
    const H3_r = [352, 386];

    // Porthole diamond/octagon inside hull-mid
    const P_t = [300, 186];
    const P_r = [334, 222];
    const P_b = [300, 258];
    const P_l = [266, 222];

    // Fins
    const FL_tip = [162, 412];
    const FL_in = [212, 398];
    const FR_tip = [438, 412];
    const FR_in = [388, 398];

    // Flame
    const Fl_l = [248, 446];
    const Fl_r = [352, 446];
    const Fl_tip = [300, 524];
    const FI_l = [274, 422];
    const FI_r = [326, 422];
    const FI_tip = [300, 480];

    // Moon (top-left) & Planet (top-right)
    const M_t = [110, 58];
    const M_r = [152, 102];
    const M_b = [110, 146];
    const M_l = [68, 102];

    const Pl_t = [490, 60];
    const Pl_r = [538, 104];
    const Pl_b = [490, 148];
    const Pl_l = [442, 104];

    // Ground hills
    const G_l = [178, 474];
    const G_cl = [232, 496];
    const G_cr = [368, 496];
    const G_r = [422, 474];

    // Frame edges
    const f_tl_t1 = sampleLine(TL, T_1);
    const f_t1_t2 = sampleLine(T_1, T_2);
    const f_t2_tr = sampleLine(T_2, TR);
    const f_tr_r1 = sampleLine(TR, R_1);
    const f_r1_r2 = sampleLine(R_1, R_2);
    const f_r2_br = sampleLine(R_2, BR);
    const f_br_b3 = sampleLine(BR, B_3);
    const f_b3_b2 = sampleLine(B_3, B_2);
    const f_b2_b1 = sampleLine(B_2, B_1);
    const f_b1_bl = sampleLine(B_1, BL);
    const f_bl_l2 = sampleLine(BL, L_2);
    const f_l2_l1 = sampleLine(L_2, L_1);
    const f_l1_tl = sampleLine(L_1, TL);

    // Space sky & celestial body edges
    const e_t1_ntip = sampleLine(T_1, N_tip);
    const e_t2_ntip = sampleLine(T_2, N_tip);
    const e_ntip_nl = sampleQuad(N_tip, [260, 102], N_l);
    const e_ntip_nr = sampleQuad(N_tip, [340, 102], N_r);
    const e_nl_nr = sampleLine(N_l, N_r);

    const e_nl_l1 = sampleLine(N_l, L_1);
    const e_nr_r1 = sampleLine(N_r, R_1);

    // Moon (top-left inside space-tl)
    const e_mt_mr = sampleQuad(M_t, [148, 62], M_r);
    const e_mr_mb = sampleQuad(M_r, [148, 142], M_b);
    const e_mb_ml = sampleQuad(M_b, [72, 142], M_l);
    const e_ml_mt = sampleQuad(M_l, [72, 62], M_t);
    // Stitch moon inside space-tl via a seam from T_1 to M_t and M_b to N_l
    const e_t1_mt = sampleLine(T_1, M_t);
    const e_mb_nl = sampleLine(M_b, N_l);

    // Planet (top-right split into brown top & orange bottom)
    const e_plt_plr = sampleQuad(Pl_t, [534, 64], Pl_r);
    const e_plr_plb = sampleQuad(Pl_r, [534, 144], Pl_b);
    const e_plb_pll = sampleQuad(Pl_b, [446, 144], Pl_l);
    const e_pll_plt = sampleQuad(Pl_l, [446, 64], Pl_t);
    const e_pll_plr = sampleQuad(Pl_l, [490, 118], Pl_r);
    const e_t2_plt = sampleLine(T_2, Pl_t);
    const e_plb_nr = sampleLine(Pl_b, N_r);

    // Hull & porthole edges
    const e_nl_h1l = sampleQuad(N_l, [230, 196], H1_l);
    const e_nr_h1r = sampleQuad(N_r, [370, 196], H1_r);
    const e_h1l_pl = sampleLine(H1_l, P_l);
    const e_h1r_pr = sampleLine(H1_r, P_r);
    const e_pt_pr = sampleQuad(P_t, [332, 188], P_r);
    const e_pr_pb = sampleQuad(P_r, [332, 256], P_b);
    const e_pb_pl = sampleQuad(P_b, [268, 256], P_l);
    const e_pl_pt = sampleQuad(P_l, [268, 188], P_t);

    const e_h1l_h2l = sampleLine(H1_l, H2_l);
    const e_h1r_h2r = sampleLine(H1_r, H2_r);
    const e_h2l_h2r = sampleLine(H2_l, H2_r);
    const e_h2l_h3l = sampleQuad(H2_l, [236, 358], H3_l);
    const e_h2r_h3r = sampleQuad(H2_r, [364, 358], H3_r);
    const e_h3l_h3r = sampleLine(H3_l, H3_r);

    // Fins
    const e_h2l_fltip = sampleQuad(H2_l, [172, 344], FL_tip);
    const e_fltip_flin = sampleLine(FL_tip, FL_in);
    const e_flin_h3l = sampleLine(FL_in, H3_l);
    const e_h2r_frtip = sampleQuad(H2_r, [428, 344], FR_tip);
    const e_frtip_frin = sampleLine(FR_tip, FR_in);
    const e_frin_h3r = sampleLine(FR_in, H3_r);

    // Flame
    const e_h3l_fil = sampleLine(H3_l, FI_l);
    const e_fil_fir = sampleLine(FI_l, FI_r);
    const e_fir_h3r = sampleLine(FI_r, H3_r);
    const e_fil_fitip = sampleQuad(FI_l, [274, 460], FI_tip);
    const e_fitip_fir = sampleQuad(FI_tip, [326, 460], FI_r);
    const e_h3l_fll = sampleQuad(H3_l, [238, 418], Fl_l);
    const e_fll_fltip = sampleQuad(Fl_l, [260, 496], Fl_tip);
    const e_fltip_flr = sampleQuad(Fl_tip, [340, 496], Fl_r);
    const e_flr_h3r = sampleQuad(Fl_r, [362, 418], H3_r);

    // Sky-ground seams
    const e_l2_gl = sampleQuad(L_2, [104, 434], G_l);
    const e_gl_fltip = sampleLine(G_l, FL_tip);
    const e_gl_gcl = sampleLine(G_l, G_cl);
    const e_gcl_fll = sampleLine(G_cl, Fl_l);
    const e_gcl_b1 = sampleLine(G_cl, B_1);
    const e_fltip_b2 = sampleLine(Fl_tip, B_2);
    const e_gcr_b3 = sampleLine(G_cr, B_3);
    const e_gcr_flr = sampleLine(G_cr, Fl_r);
    const e_gr_gcr = sampleLine(G_r, G_cr);
    const e_gr_frtip = sampleLine(G_r, FR_tip);
    const e_gr_r2 = sampleQuad(G_r, [496, 434], R_2);

    const regions = buildRegions([
      // Space top-left split around Moon
      {
        id: "space-tl-a",
        colorId: "violet",
        layout: "h",
        fontSize: 15,
        lx: 56,
        ly: 58,
        points: chain(f_tl_t1, e_t1_mt, rev(e_ml_mt), rev(e_mb_ml), e_mb_nl, e_nl_l1, f_l1_tl),
      },
      {
        id: "space-tl-b",
        colorId: "blue",
        layout: "h",
        fontSize: 15,
        lx: 186,
        ly: 90,
        points: chain(e_t1_ntip, e_ntip_nl, rev(e_mb_nl), rev(e_mr_mb), rev(e_mt_mr), rev(e_t1_mt)),
      },
      {
        id: "moon",
        colorId: "yellow",
        layout: "h",
        fontSize: 15,
        lx: 110,
        ly: 102,
        points: chain(e_mt_mr, e_mr_mb, e_mb_ml, e_ml_mt),
      },

      // Top center space
      {
        id: "space-tc",
        colorId: "blue",
        layout: "h",
        fontSize: 13,
        lx: 300,
        ly: 36,
        points: chain(f_t1_t2, e_t2_ntip, rev(e_t1_ntip)),
      },

      // Top-right space split around Planet
      {
        id: "space-tr-a",
        colorId: "blue",
        layout: "h",
        fontSize: 15,
        lx: 416,
        ly: 92,
        points: chain(rev(e_t2_ntip), e_t2_plt, rev(e_pll_plt), rev(e_plb_pll), e_plb_nr, rev(e_ntip_nr)),
      },
      {
        id: "space-tr-b",
        colorId: "violet",
        layout: "h",
        fontSize: 15,
        lx: 544,
        ly: 58,
        points: chain(f_t2_tr, f_tr_r1, rev(e_nr_r1), rev(e_plb_nr), rev(e_plr_plb), rev(e_plt_plr), rev(e_t2_plt)),
      },
      {
        id: "planet-top",
        colorId: "brown",
        layout: "h",
        fontSize: 14,
        lx: 490,
        ly: 90,
        points: chain(e_plt_plr, rev(e_pll_plr), e_pll_plt),
      },
      {
        id: "planet-bot",
        colorId: "orange",
        layout: "h",
        fontSize: 14,
        lx: 490,
        ly: 126,
        points: chain(e_pll_plr, e_plr_plb, e_plb_pll),
      },

      // Mid left & right space
      {
        id: "space-ml",
        colorId: "blue",
        layout: "h",
        fontSize: 16,
        lx: 120,
        ly: 318,
        points: chain(
          rev(e_nl_l1),
          e_nl_h1l,
          e_h1l_h2l,
          e_h2l_fltip,
          rev(e_gl_fltip),
          rev(e_l2_gl),
          f_l2_l1
        ),
      },
      {
        id: "space-mr",
        colorId: "blue",
        layout: "h",
        fontSize: 16,
        lx: 480,
        ly: 318,
        points: chain(
          e_nr_r1,
          f_r1_r2,
          rev(e_gr_r2),
          e_gr_frtip,
          rev(e_h2r_frtip),
          rev(e_h1r_h2r),
          rev(e_nr_h1r)
        ),
      },

      // Rocket parts
      {
        id: "nose-cone",
        colorId: "red",
        layout: "v",
        fontSize: 15,
        lx: 300,
        ly: 124,
        points: chain(e_ntip_nr, rev(e_nl_nr), rev(e_ntip_nl)),
      },
      {
        id: "hull-top",
        colorId: "yellow",
        layout: "h",
        fontSize: 14,
        lx: 300,
        ly: 170,
        points: chain(e_nl_nr, e_nr_h1r, e_h1r_pr, rev(e_pt_pr), rev(e_pl_pt), rev(e_h1l_pl), rev(e_nl_h1l)),
      },
      {
        id: "porthole",
        colorId: "blue",
        layout: "h",
        fontSize: 15,
        lx: 300,
        ly: 222,
        points: chain(e_pt_pr, e_pr_pb, e_pb_pl, e_pl_pt),
      },
      {
        id: "hull-mid",
        colorId: "orange",
        layout: "h",
        fontSize: 16,
        lx: 300,
        ly: 294,
        points: chain(e_h1l_pl, rev(e_pb_pl), rev(e_pr_pb), rev(e_h1r_pr), e_h1r_h2r, rev(e_h2l_h2r), rev(e_h1l_h2l)),
      },
      {
        id: "hull-bot",
        colorId: "yellow",
        layout: "h",
        fontSize: 16,
        lx: 300,
        ly: 356,
        points: chain(e_h2l_h2r, e_h2r_h3r, rev(e_h3l_h3r), rev(e_h2l_h3l)),
      },
      {
        id: "fin-left",
        colorId: "red",
        layout: "v",
        fontSize: 14,
        lx: 204,
        ly: 374,
        points: chain(e_h2l_h3l, rev(e_flin_h3l), rev(e_fltip_flin), rev(e_h2l_fltip)),
      },
      {
        id: "fin-right",
        colorId: "red",
        layout: "v",
        fontSize: 14,
        lx: 396,
        ly: 374,
        points: chain(e_h2r_frtip, e_frtip_frin, e_frin_h3r, rev(e_h2r_h3r)),
      },

      // Flame
      {
        id: "flame-base",
        colorId: "orange",
        layout: "h",
        fontSize: 13,
        lx: 300,
        ly: 404,
        points: chain(e_h3l_h3r, rev(e_fir_h3r), rev(e_fil_fir), rev(e_h3l_fil)),
      },
      {
        id: "flame-inner",
        colorId: "yellow",
        layout: "v",
        fontSize: 14,
        lx: 300,
        ly: 448,
        points: chain(e_fil_fir, rev(e_fitip_fir), rev(e_fil_fitip)),
      },
      {
        id: "flame-outer",
        colorId: "orange",
        layout: "h",
        fontSize: 14,
        lx: 300,
        ly: 496,
        points: chain(
          rev(e_h3l_fil),
          e_h3l_fll,
          e_fll_fltip,
          e_fltip_flr,
          e_flr_h3r,
          rev(e_fir_h3r),
          rev(e_fitip_fir),
          rev(e_fil_fitip)
        ),
      },

      // Bottom pockets & Green alien hills
      {
        id: "sky-bl-pocket",
        colorId: "violet",
        layout: "h",
        fontSize: 14,
        lx: 214,
        ly: 454,
        points: chain(e_gl_fltip, e_fltip_flin, e_flin_h3l, e_h3l_fll, rev(e_gcl_fll), rev(e_gl_gcl)),
      },
      {
        id: "sky-br-pocket",
        colorId: "violet",
        layout: "h",
        fontSize: 14,
        lx: 386,
        ly: 454,
        points: chain(rev(e_frin_h3r), rev(e_frtip_frin), rev(e_gr_frtip), e_gr_gcr, e_gcr_flr, e_flr_h3r),
      },
      {
        id: "hill-left",
        colorId: "green",
        layout: "h",
        fontSize: 16,
        lx: 108,
        ly: 522,
        points: chain(e_l2_gl, e_gl_gcl, e_gcl_b1, f_b1_bl, f_bl_l2),
      },
      {
        id: "launchpad-l",
        colorId: "brown",
        layout: "h",
        fontSize: 15,
        lx: 232,
        ly: 544,
        points: chain(e_gcl_fll, e_fll_fltip, e_fltip_b2, f_b2_b1, rev(e_gcl_b1)),
      },
      {
        id: "launchpad-r",
        colorId: "brown",
        layout: "h",
        fontSize: 15,
        lx: 368,
        ly: 544,
        points: chain(e_fltip_flr, rev(e_gcr_flr), e_gcr_b3, f_b3_b2, rev(e_fltip_b2)),
      },
      {
        id: "hill-right",
        colorId: "green",
        layout: "h",
        fontSize: 16,
        lx: 492,
        ly: 522,
        points: chain(e_gr_r2, f_r2_br, f_br_b3, rev(e_gcr_b3), rev(e_gr_gcr)),
      },
    ]);

    return {
      id: "rocket",
      title: "Space Rocket",
      subtitle: "26 stained-glass cosmic and rocket panels",
      supportsHomework: false,
      decorations: [
        // Decorative stars in deep space
        { type: "circle", cx: 56, cy: 162, r: 2.5, fill: "#fffdf6" },
        { type: "circle", cx: 214, cy: 130, r: 2.2, fill: "#fffdf6" },
        { type: "circle", cx: 416, cy: 160, r: 2.5, fill: "#fffdf6" },
        { type: "circle", cx: 540, cy: 184, r: 2.2, fill: "#fffdf6" },
      ],
      regions,
    };
  }

  const PICTURES = [
    buildTurkeyPicture(),
    buildButterflyPicture(),
    buildRocketPicture(),
  ];

  const PICTURE_BY_ID = Object.create(null);
  PICTURES.forEach((pic) => {
    PICTURE_BY_ID[pic.id] = pic;
  });

  global.ColorByMath = global.ColorByMath || {};
  global.ColorByMath.Pictures = {
    PICTURES,
    PICTURE_BY_ID,
    pointInPolygon,
    distToPolygon,
  };
})(window);
