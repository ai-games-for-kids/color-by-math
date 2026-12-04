(function (global) {
  "use strict";

  const STORAGE_KEY = "color_by_math_v2";
  const SVG_NS = "http://www.w3.org/2000/svg";

  const Palette = global.ColorByMath.Palette;
  const MathEngine = global.ColorByMath.MathEngine;
  const Pictures = global.ColorByMath.Pictures;
  const Sound = global.ColorByMath.Sound;

  const state = {
    playerName: "",
    pictureId: "turkey",
    mathMode: "homework",
    playStyle: "solve-and-color", // "solve-and-color" | "quick-color"
    problemsByRegion: Object.create(null),
    solvedRegions: Object.create(null),
    coloredRegions: Object.create(null),
    selectedRegionId: null,
    activeCrayonId: null,
    typedAnswer: "",
    hintVisible: false,
    hintsUsed: 0,
    hideLabels: false,
    muted: false,
    victoryShown: false,
    // modal draft state
    draftPictureId: "turkey",
    draftMathMode: "homework",
  };

  // Cached DOM references
  const dom = {};

  function createSvgEl(tag, attrs) {
    const el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach((key) => {
        el.setAttribute(key, String(attrs[key]));
      });
    }
    return el;
  }

  function getCurrentPicture() {
    return Pictures.PICTURE_BY_ID[state.pictureId] || Pictures.PICTURES[0];
  }

  function getEffectiveMathMode() {
    const pic = getCurrentPicture();
    if (state.mathMode === "homework" && !pic.supportsHomework) {
      return "addition";
    }
    return state.mathMode;
  }

  function saveState() {
    try {
      const payload = {
        playerName: state.playerName,
        pictureId: state.pictureId,
        mathMode: state.mathMode,
        playStyle: state.playStyle,
        problemsByRegion: state.problemsByRegion,
        solvedRegions: state.solvedRegions,
        coloredRegions: state.coloredRegions,
        hintsUsed: state.hintsUsed,
        hideLabels: state.hideLabels,
        muted: state.muted,
        victoryShown: state.victoryShown,
      };
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (e) {
      // Ignore storage failures
    }
  }

  function loadState() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const saved = JSON.parse(raw);
      if (!saved || !Pictures.PICTURE_BY_ID[saved.pictureId]) return false;

      state.playerName = typeof saved.playerName === "string" ? saved.playerName : "";
      state.pictureId = saved.pictureId;
      state.mathMode = saved.mathMode || "homework";
      state.playStyle =
        saved.playStyle === "quick-color" ? "quick-color" : "solve-and-color";
      state.hintsUsed = Number(saved.hintsUsed) || 0;
      state.hideLabels = Boolean(saved.hideLabels);
      state.muted = Boolean(saved.muted);
      state.victoryShown = Boolean(saved.victoryShown);

      const pic = getCurrentPicture();
      if (saved.problemsByRegion) {
        const valid = pic.regions.every((r) => Boolean(saved.problemsByRegion[r.id]));
        if (valid) {
          state.problemsByRegion = saved.problemsByRegion;
          state.solvedRegions = saved.solvedRegions || Object.create(null);
          state.coloredRegions = saved.coloredRegions || Object.create(null);
          return true;
        }
      }
      return false;
    } catch (e) {
      return false;
    }
  }

  function generateFreshProblems(keepProgress) {
    const pic = getCurrentPicture();
    const res = MathEngine.generateProblemsForPicture(pic, state.mathMode);
    state.mathMode = res.effectiveMode;
    state.problemsByRegion = res.problemsByRegion;
    if (!keepProgress) {
      state.solvedRegions = Object.create(null);
      state.coloredRegions = Object.create(null);
      state.selectedRegionId = null;
      state.typedAnswer = "";
      state.hintVisible = false;
      state.hintsUsed = 0;
      state.victoryShown = false;
    }
    saveState();
  }

  // =========================================================================
  // SVG CRAYON PATTERNS & RENDERING
  // =========================================================================
  function buildSvgDefs() {
    dom.svgDefs.innerHTML = "";
    Palette.CRAYONS.forEach((crayon) => {
      const pattern = createSvgEl("pattern", {
        id: `crayon-tex-${crayon.id}`,
        width: "18",
        height: "18",
        patternUnits: "userSpaceOnUse",
        patternTransform: "rotate(28)",
      });
      pattern.appendChild(
        createSvgEl("rect", {
          x: 0,
          y: 0,
          width: 18,
          height: 18,
          fill: crayon.fill,
        })
      );
      pattern.appendChild(
        createSvgEl("line", {
          x1: 0,
          y1: 3,
          x2: 18,
          y2: 3,
          stroke: crayon.fillLight,
          "stroke-width": 1.6,
          "stroke-opacity": 0.35,
        })
      );
      pattern.appendChild(
        createSvgEl("line", {
          x1: 0,
          y1: 11,
          x2: 18,
          y2: 11,
          stroke: crayon.fillDark,
          "stroke-width": 1.2,
          "stroke-opacity": 0.22,
        })
      );
      pattern.appendChild(
        createSvgEl("circle", {
          cx: 5,
          cy: 7,
          r: 0.9,
          fill: crayon.fillLight,
          "fill-opacity": 0.4,
        })
      );
      pattern.appendChild(
        createSvgEl("circle", {
          cx: 14,
          cy: 15,
          r: 0.8,
          fill: crayon.fillDark,
          "fill-opacity": 0.25,
        })
      );
      dom.svgDefs.appendChild(pattern);
    });
  }

  function renderPictureSvg() {
    const pic = getCurrentPicture();
    dom.svgRegions.innerHTML = "";
    dom.svgDecorations.innerHTML = "";
    dom.svgLabels.innerHTML = "";

    pic.regions.forEach((region) => {
      const path = createSvgEl("path", {
        d: region.d,
        class: "region-path",
        "data-region-id": region.id,
        tabindex: "0",
        role: "button",
      });
      path.addEventListener("click", function () {
        handleRegionClick(region.id);
      });
      path.addEventListener("keydown", function (evt) {
        if (evt.key === "Enter" || evt.key === " ") {
          evt.preventDefault();
          handleRegionClick(region.id);
        }
      });
      dom.svgRegions.appendChild(path);

      const labelGroup = createSvgEl("g", {
        class: "region-label-group",
        "data-label-id": region.id,
      });
      dom.svgLabels.appendChild(labelGroup);
    });

    (pic.decorations || []).forEach((dec) => {
      if (dec.type === "circle") {
        dom.svgDecorations.appendChild(
          createSvgEl("circle", {
            cx: dec.cx,
            cy: dec.cy,
            r: dec.r,
            fill: dec.fill || "#2b2119",
          })
        );
      } else if (dec.type === "path") {
        dom.svgDecorations.appendChild(
          createSvgEl("path", {
            d: dec.d,
            fill: "none",
            stroke: dec.stroke || "#2b2119",
            "stroke-width": dec.strokeWidth || 3,
            "stroke-linecap": "round",
          })
        );
      }
    });

    updateSvgStates();
  }

  function updateSvgStates() {
    const pic = getCurrentPicture();
    pic.regions.forEach((region) => {
      const prob = state.problemsByRegion[region.id];
      const isSolved = Boolean(state.solvedRegions[region.id]);
      const coloredId = state.coloredRegions[region.id];
      const isSelected = state.selectedRegionId === region.id;
      const isAwaitingColor = isSolved && !coloredId;

      const pathEl = dom.svgRegions.querySelector(`[data-region-id="${region.id}"]`);
      const labelGroup = dom.svgLabels.querySelector(`[data-label-id="${region.id}"]`);
      if (!pathEl || !labelGroup || !prob) return;

      const crayon = coloredId ? Palette.CRAYON_BY_ID[coloredId] : null;
      if (crayon) {
        pathEl.setAttribute("fill", `url(#crayon-tex-${crayon.id})`);
      } else if (isSelected) {
        pathEl.setAttribute("fill", "#fff4dc");
      } else if (isAwaitingColor) {
        pathEl.setAttribute("fill", "#eef6ff");
      } else {
        pathEl.setAttribute("fill", "#fffdf8");
      }

      pathEl.classList.toggle("is-selected", isSelected);
      pathEl.classList.toggle("is-awaiting-color", isAwaitingColor && !isSelected);

      const opSym = MathEngine.formatOpSymbol(prob.op);
      const statusLabel = crayon
        ? `${prob.a} ${opSym} ${prob.b} = ${prob.answer}, colored ${crayon.name}`
        : isSolved
          ? `${prob.a} ${opSym} ${prob.b} = ${prob.answer}, ready to color`
          : `${prob.a} ${opSym} ${prob.b}`;
      pathEl.setAttribute("aria-label", statusLabel);

      // Render label inside region
      labelGroup.innerHTML = "";
      const textFill = crayon ? crayon.textOnFill : "#2b2119";
      const textStroke = crayon ? crayon.textHalo : "rgba(255, 253, 248, 0.85)";
      const fs = region.fontSize || 15;

      if (region.layout === "v") {
        const topShift = isSolved ? -fs * 0.92 : -fs * 0.56;
        const midShift = isSolved ? -fs * 0.04 : fs * 0.34;
        const barShift = isSolved ? fs * 0.48 : fs * 0.84;

        const t1 = createSvgEl("text", {
          x: region.lx + 3,
          y: region.ly + topShift,
          class: "region-label-text",
          "font-size": fs,
          fill: textFill,
          stroke: textStroke,
        });
        t1.textContent = String(prob.a);
        labelGroup.appendChild(t1);

        const t2 = createSvgEl("text", {
          x: region.lx,
          y: region.ly + midShift,
          class: "region-label-text",
          "font-size": fs,
          fill: textFill,
          stroke: textStroke,
        });
        t2.textContent = `${opSym}${prob.b}`;
        labelGroup.appendChild(t2);

        const line = createSvgEl("line", {
          x1: region.lx - fs * 0.85,
          y1: region.ly + barShift,
          x2: region.lx + fs * 0.85,
          y2: region.ly + barShift,
          stroke: textFill,
          "stroke-width": 1.6,
          "stroke-linecap": "round",
        });
        labelGroup.appendChild(line);

        if (isSolved) {
          const ansText = createSvgEl("text", {
            x: region.lx,
            y: region.ly + fs * 1.15,
            class: "region-answer-text",
            "font-size": fs + 2,
            fill: crayon ? crayon.textOnFill : "#1d4ed8",
            stroke: textStroke,
          });
          ansText.textContent = String(prob.answer);
          labelGroup.appendChild(ansText);
        }
      } else {
        const text = createSvgEl("text", {
          x: region.lx,
          y: region.ly,
          class: "region-label-text",
          "font-size": isSolved ? Math.max(12.5, fs - 1.5) : fs,
          fill: textFill,
          stroke: textStroke,
        });
        text.textContent = isSolved
          ? `${prob.a}${opSym}${prob.b}=${prob.answer}`
          : `${prob.a}${opSym}${prob.b}=`;
        labelGroup.appendChild(text);
      }
    });

    dom.artworkSvg.classList.toggle("hide-labels", state.hideLabels);
  }

  // =========================================================================
  // CRAYON TRAY RENDERING
  // =========================================================================
  function buildCrayonSvgMarkup(crayon) {
    return `
      <svg class="crayon-svg" viewBox="0 0 130 42" aria-hidden="true">
        <!-- Crayon tip -->
        <polygon points="8,21 28,9 28,33" fill="${crayon.fill}" stroke="#2b2119" stroke-width="2" stroke-linejoin="round" />
        <polygon points="10,21 26,13 26,20" fill="${crayon.fillLight}" fill-opacity="0.55" />
        <!-- Crayon body -->
        <rect x="28" y="8" width="94" height="26" rx="4" fill="${crayon.fill}" stroke="#2b2119" stroke-width="2" />
        <!-- Paper wrapper -->
        <rect x="38" y="8" width="70" height="26" fill="${crayon.wrapper}" stroke="#2b2119" stroke-width="2" />
        <!-- Wrapper stripes -->
        <rect x="44" y="8" width="5" height="26" fill="#2b2119" fill-opacity="0.35" />
        <rect x="97" y="8" width="5" height="26" fill="#2b2119" fill-opacity="0.35" />
        <!-- Oval label -->
        <ellipse cx="73" cy="21" rx="19" ry="8.5" fill="#fffdf8" fill-opacity="0.92" />
        <text x="73" y="21.5" text-anchor="middle" dominant-baseline="central"
          font-family="Fredoka, Nunito, sans-serif" font-size="10.5" font-weight="700" fill="#2b2119">
          ${crayon.name}
        </text>
      </svg>
    `;
  }

  function renderCrayonTray() {
    const mode = getEffectiveMathMode();
    const pic = getCurrentPicture();
    dom.crayonTray.innerHTML = "";

    const awaitingCrayon =
      state.playStyle === "solve-and-color" &&
      state.selectedRegionId &&
      state.solvedRegions[state.selectedRegionId] &&
      !state.coloredRegions[state.selectedRegionId];

    Palette.CRAYONS.forEach((crayon) => {
      const nums = Palette.getNumbersForMode(crayon.id, mode);
      const totalForColor = pic.regions.filter((r) => r.colorId === crayon.id).length;
      const coloredForColor = pic.regions.filter(
        (r) => r.colorId === crayon.id && state.coloredRegions[r.id] === crayon.id
      ).length;
      const isComplete = totalForColor > 0 && coloredForColor === totalForColor;
      const isActive = state.activeCrayonId === crayon.id;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "crayon-btn";
      if (isActive) btn.classList.add("is-active");
      if (isComplete) btn.classList.add("is-complete");
      if (awaitingCrayon && !isComplete) btn.classList.add("is-pulse");

      btn.setAttribute("data-crayon-id", crayon.id);
      btn.setAttribute("aria-pressed", isActive ? "true" : "false");
      btn.setAttribute(
        "aria-label",
        `${crayon.name} crayon for ${nums.join(", ")}${isComplete ? ", completed" : ""}`
      );

      btn.innerHTML = `
        ${isComplete ? '<span class="crayon-done-badge" aria-hidden="true">✓</span>' : ""}
        ${buildCrayonSvgMarkup(crayon)}
        <span class="crayon-numbers">${nums.join(", ")}</span>
      `;

      btn.addEventListener("click", function () {
        handleCrayonClick(crayon.id);
      });

      dom.crayonTray.appendChild(btn);
    });
  }

  // =========================================================================
  // GAME INTERACTION LOGIC
  // =========================================================================
  function getNextUnsolvedRegionId() {
    const pic = getCurrentPicture();
    const unsolved = pic.regions.find((r) => !state.solvedRegions[r.id]);
    if (unsolved) return unsolved.id;
    const uncolored = pic.regions.find((r) => !state.coloredRegions[r.id]);
    return uncolored ? uncolored.id : null;
  }

  function flashRegionWrong(regionId) {
    const el = dom.svgRegions.querySelector(`[data-region-id="${regionId}"]`);
    if (!el) return;
    el.classList.remove("is-wrong");
    void el.offsetWidth;
    el.classList.add("is-wrong");
  }

  function flashRegionColored(regionId) {
    const el = dom.svgRegions.querySelector(`[data-region-id="${regionId}"]`);
    if (!el) return;
    el.classList.remove("is-just-colored");
    void el.offsetWidth;
    el.classList.add("is-just-colored");
  }

  function handleRegionClick(regionId) {
    const prob = state.problemsByRegion[regionId];
    if (!prob) return;

    // Quick Color Mode
    if (state.playStyle === "quick-color") {
      if (state.coloredRegions[regionId]) {
        Sound.playSelect();
        setQuickFeedback(`Already colored ${Palette.CRAYON_BY_ID[state.coloredRegions[regionId]].name}!`, "good");
        return;
      }
      if (!state.activeCrayonId) {
        Sound.playWrong();
        setQuickFeedback("Pick a crayon below first!", "bad");
        return;
      }
      const picked = Palette.CRAYON_BY_ID[state.activeCrayonId];
      if (prob.colorId === state.activeCrayonId) {
        state.solvedRegions[regionId] = true;
        state.coloredRegions[regionId] = state.activeCrayonId;
        Sound.playColor();
        flashRegionColored(regionId);
        const opSym = MathEngine.formatOpSymbol(prob.op);
        setQuickFeedback(`Nice! ${prob.a} ${opSym} ${prob.b} = ${prob.answer} (${picked.name})!`, "good");
        saveState();
        renderAll();
        checkVictory();
      } else {
        Sound.playWrong();
        flashRegionWrong(regionId);
        const opSym = MathEngine.formatOpSymbol(prob.op);
        setQuickFeedback(
          `Not ${picked.name}! Try solving ${prob.a} ${opSym} ${prob.b} first.`,
          "bad"
        );
      }
      return;
    }

    // Solve & Color Mode
    if (state.coloredRegions[regionId]) {
      Sound.playSelect();
      state.selectedRegionId = regionId;
      renderAll();
      return;
    }

    // If already solved and a crayon is already active, allow quick tap to color!
    if (state.solvedRegions[regionId] && state.activeCrayonId) {
      if (prob.colorId === state.activeCrayonId) {
        colorRegionWithCrayon(regionId, state.activeCrayonId);
        return;
      }
    }

    Sound.playSelect();
    state.selectedRegionId = regionId;
    state.typedAnswer = "";
    state.hintVisible = false;
    setSolverFeedback("", "");
    renderAll();
  }

  function handleCrayonClick(crayonId) {
    const crayon = Palette.CRAYON_BY_ID[crayonId];
    if (!crayon) return;

    if (state.playStyle === "quick-color") {
      Sound.playCrayonPick();
      state.activeCrayonId = crayonId;
      setQuickFeedback(`Tap any space that equals ${Palette.getNumbersForMode(crayonId, getEffectiveMathMode()).join(" or ")}!`, "");
      renderAll();
      return;
    }

    // Solve & Color mode
    const selId = state.selectedRegionId;
    if (selId && state.solvedRegions[selId] && !state.coloredRegions[selId]) {
      const prob = state.problemsByRegion[selId];
      if (prob.colorId === crayonId) {
        state.activeCrayonId = crayonId;
        colorRegionWithCrayon(selId, crayonId);
      } else {
        Sound.playWrong();
        wiggleEquationStage();
        setSolverFeedback(
          `Oops! ${crayon.name} is for ${Palette.getNumbersForMode(crayonId, getEffectiveMathMode()).join(", ")}. Your answer is ${prob.answer}!`,
          "bad"
        );
      }
      return;
    }

    // Otherwise toggle/select active crayon for tapping pre-solved regions
    Sound.playCrayonPick();
    state.activeCrayonId = state.activeCrayonId === crayonId ? null : crayonId;
    renderAll();
  }

  function colorRegionWithCrayon(regionId, crayonId) {
    state.coloredRegions[regionId] = crayonId;
    Sound.playColor();
    flashRegionColored(regionId);

    // Move selection automatically to the next uncolored/unsolved space if helpful
    const nextId = getNextUnsolvedRegionId();
    state.selectedRegionId = nextId;
    state.typedAnswer = "";
    state.hintVisible = false;
    setSolverFeedback("", "");

    saveState();
    renderAll();
    checkVictory();
  }

  function submitAnswer() {
    const selId = state.selectedRegionId;
    if (!selId) return;
    const prob = state.problemsByRegion[selId];
    if (!prob || state.solvedRegions[selId]) return;

    if (state.typedAnswer === "") {
      Sound.playWrong();
      wiggleEquationStage();
      setSolverFeedback("Type your answer first!", "bad");
      return;
    }

    const guess = Number(state.typedAnswer);
    if (guess === prob.answer) {
      state.solvedRegions[selId] = true;
      state.typedAnswer = "";
      state.hintVisible = false;
      Sound.playSolved();
      const opSym = MathEngine.formatOpSymbol(prob.op);
      // Do NOT name the color! Let the child find the number in the crayon key.
      setSolverFeedback(
        `Awesome! ${prob.a} ${opSym} ${prob.b} = ${prob.answer}. Now find ${prob.answer} in the crayon key below!`,
        "good"
      );
      saveState();
      renderAll();
    } else {
      Sound.playWrong();
      wiggleEquationStage();
      setSolverFeedback("Not quite! Try counting with the hint dots or try again.", "bad");
      state.typedAnswer = "";
      updateAnswerBox();
    }
  }

  function revealAnswer() {
    const selId = state.selectedRegionId;
    if (!selId) return;
    const prob = state.problemsByRegion[selId];
    if (!prob || state.solvedRegions[selId]) return;

    state.solvedRegions[selId] = true;
    state.typedAnswer = "";
    state.hintVisible = false;
    state.hintsUsed += 1;
    Sound.playSolved();
    const opSym = MathEngine.formatOpSymbol(prob.op);
    setSolverFeedback(
      `${prob.a} ${opSym} ${prob.b} = ${prob.answer}. Find ${prob.answer} in the crayon key below!`,
      "good"
    );
    saveState();
    renderAll();
  }

  function wiggleEquationStage() {
    dom.equationStage.classList.remove("is-wiggling");
    void dom.equationStage.offsetWidth;
    dom.equationStage.classList.add("is-wiggling");
  }

  function setSolverFeedback(msg, kind) {
    dom.solverFeedback.textContent = msg;
    dom.solverFeedback.className = "solver-feedback";
    if (kind === "good") dom.solverFeedback.classList.add("is-good");
    if (kind === "bad") dom.solverFeedback.classList.add("is-bad");
  }

  function setQuickFeedback(msg, kind) {
    dom.quickFeedback.textContent = msg;
    dom.quickFeedback.className = "solver-feedback";
    if (kind === "good") dom.quickFeedback.classList.add("is-good");
    if (kind === "bad") dom.quickFeedback.classList.add("is-bad");
  }

  function updateAnswerBox() {
    const box = dom.eqAnswerBox;
    if (state.typedAnswer !== "") {
      box.textContent = state.typedAnswer;
      box.classList.add("has-value");
    } else {
      box.textContent = "?";
      box.classList.remove("has-value");
    }
  }

  // =========================================================================
  // VISUAL DOT-COUNTING HINT
  // =========================================================================
  function renderHintDots(prob) {
    dom.hintDots.innerHTML = "";
    if (!prob) return;

    function createDotRow(label, count, dotClass, crossedCount) {
      const row = document.createElement("div");
      row.className = "hint-group";
      if (label) {
        const lbl = document.createElement("span");
        lbl.className = "hint-group-label";
        lbl.textContent = label;
        row.appendChild(lbl);
      }

      let chunk = null;
      for (let i = 0; i < count; i += 1) {
        if (i % 5 === 0) {
          chunk = document.createElement("span");
          chunk.className = "hint-dot-chunk";
          row.appendChild(chunk);
        }
        const dot = document.createElement("span");
        dot.className = `hint-dot ${dotClass}`;
        if (crossedCount && i >= count - crossedCount) {
          dot.classList.add("hint-dot-crossed");
        }
        chunk.appendChild(dot);
      }
      return row;
    }

    if (prob.op === "+") {
      dom.hintTitle.textContent = `Count all the dots (${prob.a} + ${prob.b}):`;
      dom.hintDots.appendChild(createDotRow(`${prob.a}:`, prob.a, "hint-dot-a", 0));
      dom.hintDots.appendChild(createDotRow(`${prob.b}:`, prob.b, "hint-dot-b", 0));
    } else if (prob.op === "-") {
      dom.hintTitle.textContent = `Start with ${prob.a}, take away ${prob.b}:`;
      dom.hintDots.appendChild(createDotRow("", prob.a, "hint-dot-a", prob.b));
    } else {
      dom.hintTitle.textContent = `Count ${prob.a} groups of ${prob.b}:`;
      for (let r = 0; r < prob.a; r += 1) {
        dom.hintDots.appendChild(createDotRow(`${r + 1}:`, prob.b, "hint-dot-a", 0));
      }
    }
  }

  // =========================================================================
  // UI RENDERING
  // =========================================================================
  function renderSolverPanel() {
    const isQuick = state.playStyle === "quick-color";
    dom.styleSolveBtn.classList.toggle("is-active", !isQuick);
    dom.styleSolveBtn.setAttribute("aria-checked", String(!isQuick));
    dom.styleQuickBtn.classList.toggle("is-active", isQuick);
    dom.styleQuickBtn.setAttribute("aria-checked", String(isQuick));

    if (isQuick) {
      dom.solverEmpty.hidden = true;
      dom.solverActive.hidden = true;
      dom.solverQuick.hidden = false;

      if (state.activeCrayonId) {
        const c = Palette.CRAYON_BY_ID[state.activeCrayonId];
        const nums = Palette.getNumbersForMode(c.id, getEffectiveMathMode()).join(", ");
        dom.quickActiveCrayon.innerHTML = `
          <span class="quick-swatch" style="background:${c.fill}"></span>
          <span>${c.name}: ${nums}</span>
        `;
      } else {
        dom.quickActiveCrayon.textContent = "No crayon selected yet — tap one below!";
      }
      return;
    }

    dom.solverQuick.hidden = true;
    const selId = state.selectedRegionId;
    if (!selId || !state.problemsByRegion[selId]) {
      dom.solverEmpty.hidden = false;
      dom.solverActive.hidden = true;
      return;
    }

    const prob = state.problemsByRegion[selId];
    const isSolved = Boolean(state.solvedRegions[selId]);
    const isColored = Boolean(state.coloredRegions[selId]);

    if (isColored) {
      const c = Palette.CRAYON_BY_ID[state.coloredRegions[selId]];
      dom.solverEmpty.hidden = false;
      dom.solverActive.hidden = true;
      dom.solverEmptyDesc.textContent = `That space (${prob.a} ${MathEngine.formatOpSymbol(prob.op)} ${prob.b} = ${prob.answer}) is colored ${c.name}! Pick another white space.`;
      return;
    }

    dom.solverEmpty.hidden = true;
    dom.solverActive.hidden = false;

    dom.eqA.textContent = String(prob.a);
    dom.eqOp.textContent = MathEngine.formatOpSymbol(prob.op);
    dom.eqB.textContent = String(prob.b);

    if (isSolved) {
      dom.eqAnswerBox.textContent = String(prob.answer);
      dom.eqAnswerBox.classList.remove("has-value");
      dom.eqAnswerBox.classList.add("is-solved");
      dom.keypadArea.hidden = true;
      dom.hintBox.hidden = true;
      dom.crayonPromptArea.hidden = false;
      dom.solvedNumberValue.textContent = String(prob.answer);
      dom.solvedNumberRepeat.textContent = String(prob.answer);
    } else {
      dom.eqAnswerBox.classList.remove("is-solved");
      updateAnswerBox();
      dom.keypadArea.hidden = false;
      dom.crayonPromptArea.hidden = true;
      if (state.hintVisible) {
        dom.hintBox.hidden = false;
        renderHintDots(prob);
      } else {
        dom.hintBox.hidden = true;
      }
    }
  }

  function renderHeaderAndProgress() {
    const pic = getCurrentPicture();
    const modeObj =
      MathEngine.MATH_MODES.find((m) => m.id === getEffectiveMathMode()) ||
      MathEngine.MATH_MODES[0];

    dom.playerNameInput.value = state.playerName;
    dom.badgePicture.textContent = pic.title;
    dom.badgeMode.textContent = modeObj.label;

    const total = pic.regions.length;
    const colored = pic.regions.filter((r) => Boolean(state.coloredRegions[r.id])).length;
    const pct = total > 0 ? Math.round((colored / total) * 100) : 0;

    dom.progressText.textContent = `${colored} / ${total} colored`;
    dom.progressFill.style.width = `${pct}%`;

    dom.btnToggleLabels.setAttribute("aria-pressed", String(state.hideLabels));
    dom.toggleLabelsText.textContent = state.hideLabels ? "Show Math" : "Hide Math";

    Sound.setMuted(state.muted);
    dom.btnSound.setAttribute("aria-pressed", String(state.muted));
    dom.soundIcon.textContent = state.muted ? "🔇" : "🔊";
    dom.soundText.textContent = state.muted ? "Muted" : "Sound";
  }

  function renderAll() {
    renderHeaderAndProgress();
    updateSvgStates();
    renderSolverPanel();
    renderCrayonTray();
  }

  // =========================================================================
  // VICTORY & CONFETTI
  // =========================================================================
  function checkVictory() {
    const pic = getCurrentPicture();
    const allColored = pic.regions.every((r) => Boolean(state.coloredRegions[r.id]));
    if (!allColored || state.victoryShown) return;

    state.victoryShown = true;
    saveState();
    Sound.playVictory();
    launchConfetti();

    const name = (state.playerName || "").trim();
    dom.victoryTitle.textContent = name ? `Amazing job, ${name}! ★` : "Amazing job! ★";
    dom.victorySubtitle.textContent = `You solved and colored all ${pic.regions.length} spaces of ${pic.title}!`;

    const modeObj =
      MathEngine.MATH_MODES.find((m) => m.id === getEffectiveMathMode()) ||
      MathEngine.MATH_MODES[0];

    dom.victoryStats.innerHTML = `
      <span class="stat-pill">🎨 ${pic.regions.length} / ${pic.regions.length} spaces</span>
      <span class="stat-pill">🧮 ${modeObj.shortLabel}</span>
      <span class="stat-pill">💡 ${state.hintsUsed} hints used</span>
    `;

    dom.victoryDialog.showModal();
  }

  function launchConfetti() {
    if (
      global.matchMedia &&
      global.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const canvas = dom.confettiCanvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = global.innerWidth;
    canvas.height = global.innerHeight;

    const colors = Palette.CRAYONS.map((c) => c.fill);
    const particles = [];
    for (let i = 0; i < 110; i += 1) {
      particles.push({
        x: Math.random() * canvas.width,
        y: -20 - Math.random() * canvas.height * 0.4,
        w: 7 + Math.random() * 6,
        h: 10 + Math.random() * 8,
        vx: (Math.random() - 0.5) * 4,
        vy: 3 + Math.random() * 4.5,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.2,
        color: colors[i % colors.length],
      });
    }

    let frames = 0;
    function tick() {
      frames += 1;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;

      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.06;
        p.rot += p.vRot;
        if (p.y < canvas.height + 30) alive = true;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });

      if (alive && frames < 220) {
        global.requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }

    global.requestAnimationFrame(tick);
  }

  // =========================================================================
  // PNG EXPORT (Works over both HTTP and file:// without tainted canvas)
  // =========================================================================
  function exportArtworkPng() {
    const svgClone = dom.artworkSvg.cloneNode(true);
    svgClone.setAttribute("xmlns", SVG_NS);
    svgClone.setAttribute("width", "600");
    svgClone.setAttribute("height", "600");

    // Inline styles so standalone SVG renders identically inside Image()
    const styleEl = createSvgEl("style");
    styleEl.textContent = `
      .region-path { stroke: #2b2119; stroke-width: 2.3; stroke-linejoin: round; }
      .region-label-text {
        font-family: "Nunito", "Fredoka", "Arial Rounded MT Bold", sans-serif;
        font-weight: 800; text-anchor: middle; dominant-baseline: central;
        paint-order: stroke fill; stroke-width: 3.5px; stroke-linejoin: round;
      }
      .region-answer-text {
        font-family: "Patrick Hand", "Comic Sans MS", cursive, sans-serif;
        font-weight: 700; text-anchor: middle; dominant-baseline: central;
        paint-order: stroke fill; stroke-width: 3.5px; stroke-linejoin: round;
      }
    `;
    svgClone.insertBefore(styleEl, svgClone.firstChild);

    if (state.hideLabels) {
      const labels = svgClone.querySelector("#svg-labels");
      if (labels) labels.setAttribute("opacity", "0");
    }

    const serializer = new XMLSerializer();
    const svgText = serializer.serializeToString(svgClone);
    const svgDataUrl =
      "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgText);

    const img = new Image();
    img.onload = function () {
      const outCanvas = document.createElement("canvas");
      outCanvas.width = 720;
      outCanvas.height = 800;
      const ctx = outCanvas.getContext("2d");
      if (!ctx) return;

      // Cream worksheet background
      ctx.fillStyle = "#fffdf8";
      ctx.fillRect(0, 0, outCanvas.width, outCanvas.height);

      // Banner header with Name + Star
      const name = (state.playerName || "").trim();
      ctx.fillStyle = "#2b2119";
      ctx.font = "bold 34px 'Patrick Hand', 'Comic Sans MS', sans-serif";
      ctx.fillText(name ? `Name: ${name}  ★` : "Color by Math  ★", 56, 56);

      ctx.fillStyle = "#6e5d4f";
      ctx.font = "600 18px 'Nunito', sans-serif";
      ctx.fillText(`${getCurrentPicture().title} — Color by Math`, 56, 86);

      ctx.drawImage(img, 60, 108, 600, 600);

      // Mini key dots along bottom
      Palette.CRAYONS.forEach((crayon, i) => {
        const cx = 86 + i * 90;
        const cy = 746;
        ctx.beginPath();
        ctx.arc(cx, cy, 12, 0, Math.PI * 2);
        ctx.fillStyle = crayon.fill;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#2b2119";
        ctx.stroke();

        ctx.fillStyle = "#2b2119";
        ctx.font = "bold 13px 'Nunito', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(crayon.name, cx, cy + 28);
      });

      const link = document.createElement("a");
      link.download = `color-by-math-${state.pictureId}.png`;
      link.href = outCanvas.toDataURL("image/png");
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    };
    img.src = svgDataUrl;
  }

  // =========================================================================
  // OPTIONS DIALOG RENDERING
  // =========================================================================
  function openOptionsDialog() {
    state.draftPictureId = state.pictureId;
    state.draftMathMode = state.mathMode;
    renderOptionsChoices();
    dom.optionsDialog.showModal();
  }

  function renderOptionsChoices() {
    dom.pictureChoices.innerHTML = "";
    Pictures.PICTURES.forEach((pic) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "choice-card";
      if (state.draftPictureId === pic.id) btn.classList.add("is-selected");
      btn.innerHTML = `
        <span class="choice-card-title">${pic.title}</span>
        <span class="choice-card-sub">${pic.regions.length} spaces</span>
      `;
      btn.addEventListener("click", function () {
        state.draftPictureId = pic.id;
        if (!pic.supportsHomework && state.draftMathMode === "homework") {
          state.draftMathMode = "addition";
        }
        renderOptionsChoices();
      });
      dom.pictureChoices.appendChild(btn);
    });

    const draftPic = Pictures.PICTURE_BY_ID[state.draftPictureId] || Pictures.PICTURES[0];
    dom.modeChoices.innerHTML = "";
    MathEngine.MATH_MODES.forEach((mode) => {
      const disabled = mode.id === "homework" && !draftPic.supportsHomework;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mode-btn";
      if (state.draftMathMode === mode.id && !disabled) btn.classList.add("is-selected");
      if (disabled) btn.classList.add("is-disabled");
      btn.disabled = disabled;
      btn.innerHTML = `
        <span class="choice-card-title">${mode.label}</span>
        <span class="choice-card-sub">${disabled ? "Available on Autumn Turkey" : mode.description}</span>
      `;
      btn.addEventListener("click", function () {
        if (disabled) return;
        state.draftMathMode = mode.id;
        renderOptionsChoices();
      });
      dom.modeChoices.appendChild(btn);
    });
  }

  // =========================================================================
  // EVENT WIRING & BOOTSTRAP
  // =========================================================================
  function wireDialogClose(dialogEl) {
    dialogEl.addEventListener("click", function (evt) {
      if (evt.target === dialogEl) {
        dialogEl.close();
      }
    });
  }

  function bindEvents() {
    dom.playerNameInput.addEventListener("input", function () {
      state.playerName = dom.playerNameInput.value;
      saveState();
    });

    dom.styleSolveBtn.addEventListener("click", function () {
      Sound.playSelect();
      state.playStyle = "solve-and-color";
      saveState();
      renderAll();
    });

    dom.styleQuickBtn.addEventListener("click", function () {
      Sound.playSelect();
      state.playStyle = "quick-color";
      state.selectedRegionId = null;
      saveState();
      renderAll();
    });

    dom.btnNextUnsolved.addEventListener("click", function () {
      const nextId = getNextUnsolvedRegionId();
      if (nextId) handleRegionClick(nextId);
    });

    dom.btnJumpNextAfterSolve.addEventListener("click", function () {
      const pic = getCurrentPicture();
      const nextUnsolved = pic.regions.find(
        (r) => !state.solvedRegions[r.id] && r.id !== state.selectedRegionId
      );
      if (nextUnsolved) {
        handleRegionClick(nextUnsolved.id);
      } else {
        setSolverFeedback("All spaces are solved! Tap the matching crayon below to finish coloring!", "good");
      }
    });

    // Keypad buttons
    dom.keypadArea.addEventListener("click", function (evt) {
      const btn = evt.target.closest("button");
      if (!btn) return;
      const digit = btn.getAttribute("data-digit");
      const action = btn.getAttribute("data-action");
      if (digit !== null) {
        if (state.typedAnswer.length < 2) {
          Sound.playKey();
          state.typedAnswer += digit;
          updateAnswerBox();
        }
      } else if (action === "backspace") {
        Sound.playKey();
        state.typedAnswer = state.typedAnswer.slice(0, -1);
        updateAnswerBox();
      } else if (action === "check") {
        submitAnswer();
      }
    });

    // Physical keyboard support for Solve & Color mode
    document.addEventListener("keydown", function (evt) {
      if (
        evt.target &&
        (evt.target.tagName === "INPUT" || evt.target.tagName === "TEXTAREA")
      ) {
        return;
      }
      if (dom.optionsDialog.open || dom.resetDialog.open || dom.victoryDialog.open) {
        return;
      }
      if (state.playStyle !== "solve-and-color" || !state.selectedRegionId) return;
      if (state.solvedRegions[state.selectedRegionId]) return;

      if (/^[0-9]$/.test(evt.key)) {
        evt.preventDefault();
        if (state.typedAnswer.length < 2) {
          Sound.playKey();
          state.typedAnswer += evt.key;
          updateAnswerBox();
        }
      } else if (evt.key === "Backspace") {
        evt.preventDefault();
        Sound.playKey();
        state.typedAnswer = state.typedAnswer.slice(0, -1);
        updateAnswerBox();
      } else if (evt.key === "Enter") {
        evt.preventDefault();
        submitAnswer();
      }
    });

    dom.btnHint.addEventListener("click", function () {
      if (!state.hintVisible) {
        state.hintVisible = true;
        state.hintsUsed += 1;
        saveState();
      }
      Sound.playSelect();
      renderSolverPanel();
    });

    dom.btnReveal.addEventListener("click", revealAnswer);

    // Header actions
    dom.btnOptions.addEventListener("click", openOptionsDialog);

    dom.btnApplyOptions.addEventListener("click", function () {
      state.pictureId = state.draftPictureId;
      state.mathMode = state.draftMathMode;
      generateFreshProblems(false);
      setSolverFeedback("", "");
      setQuickFeedback("", "");
      renderPictureSvg();
      renderAll();
      dom.optionsDialog.close();
    });

    dom.btnToggleLabels.addEventListener("click", function () {
      state.hideLabels = !state.hideLabels;
      Sound.playSelect();
      saveState();
      renderAll();
    });

    dom.btnSound.addEventListener("click", function () {
      state.muted = !state.muted;
      Sound.setMuted(state.muted);
      if (!state.muted) Sound.playSelect();
      saveState();
      renderHeaderAndProgress();
    });

    dom.btnSavePng.addEventListener("click", function () {
      Sound.playSelect();
      exportArtworkPng();
    });

    dom.btnReset.addEventListener("click", function () {
      dom.resetDialog.showModal();
    });

    dom.btnConfirmReset.addEventListener("click", function () {
      generateFreshProblems(false);
      setSolverFeedback("", "");
      setQuickFeedback("", "");
      renderPictureSvg();
      renderAll();
      dom.resetDialog.close();
    });

    // Victory modal buttons
    dom.btnVictoryAdmire.addEventListener("click", function () {
      state.hideLabels = true;
      saveState();
      renderAll();
      dom.victoryDialog.close();
    });

    dom.btnVictorySave.addEventListener("click", function () {
      exportArtworkPng();
    });

    dom.btnVictoryFresh.addEventListener("click", function () {
      if (state.mathMode === "homework") {
        state.mathMode = "addition";
      }
      generateFreshProblems(false);
      state.hideLabels = false;
      setSolverFeedback("", "");
      renderPictureSvg();
      renderAll();
      dom.victoryDialog.close();
    });

    dom.btnVictoryOther.addEventListener("click", function () {
      dom.victoryDialog.close();
      openOptionsDialog();
    });

    // Close dialog buttons + backdrop dismiss
    document.querySelectorAll("[data-close-dialog]").forEach((btn) => {
      btn.addEventListener("click", function () {
        const target = document.getElementById(btn.getAttribute("data-close-dialog"));
        if (target) target.close();
      });
    });

    wireDialogClose(dom.optionsDialog);
    wireDialogClose(dom.resetDialog);
    wireDialogClose(dom.victoryDialog);
  }

  function cacheDom() {
    dom.confettiCanvas = document.getElementById("confetti-canvas");
    dom.playerNameInput = document.getElementById("player-name-input");
    dom.btnOptions = document.getElementById("btn-options");
    dom.btnToggleLabels = document.getElementById("btn-toggle-labels");
    dom.toggleLabelsText = document.getElementById("toggle-labels-text");
    dom.btnSound = document.getElementById("btn-sound");
    dom.soundIcon = document.getElementById("sound-icon");
    dom.soundText = document.getElementById("sound-text");
    dom.btnSavePng = document.getElementById("btn-save-png");
    dom.btnReset = document.getElementById("btn-reset");

    dom.badgePicture = document.getElementById("badge-picture");
    dom.badgeMode = document.getElementById("badge-mode");
    dom.progressText = document.getElementById("progress-text");
    dom.progressFill = document.getElementById("progress-fill");

    dom.artworkSvg = document.getElementById("artwork-svg");
    dom.svgDefs = document.getElementById("svg-defs");
    dom.svgRegions = document.getElementById("svg-regions");
    dom.svgDecorations = document.getElementById("svg-decorations");
    dom.svgLabels = document.getElementById("svg-labels");

    dom.styleSolveBtn = document.getElementById("style-solve-btn");
    dom.styleQuickBtn = document.getElementById("style-quick-btn");
    dom.solverEmpty = document.getElementById("solver-empty");
    dom.solverEmptyDesc = document.getElementById("solver-empty-desc");
    dom.btnNextUnsolved = document.getElementById("btn-next-unsolved");

    dom.solverActive = document.getElementById("solver-active");
    dom.equationStage = document.getElementById("equation-stage");
    dom.eqA = document.getElementById("eq-a");
    dom.eqOp = document.getElementById("eq-op");
    dom.eqB = document.getElementById("eq-b");
    dom.eqAnswerBox = document.getElementById("eq-answer-box");
    dom.solverFeedback = document.getElementById("solver-feedback");
    dom.hintBox = document.getElementById("hint-box");
    dom.hintTitle = document.getElementById("hint-title");
    dom.hintDots = document.getElementById("hint-dots");
    dom.keypadArea = document.getElementById("keypad-area");
    dom.btnHint = document.getElementById("btn-hint");
    dom.btnReveal = document.getElementById("btn-reveal");
    dom.crayonPromptArea = document.getElementById("crayon-prompt-area");
    dom.solvedNumberValue = document.getElementById("solved-number-value");
    dom.solvedNumberRepeat = document.getElementById("solved-number-repeat");
    dom.btnJumpNextAfterSolve = document.getElementById("btn-jump-next-after-solve");

    dom.solverQuick = document.getElementById("solver-quick");
    dom.quickActiveCrayon = document.getElementById("quick-active-crayon");
    dom.quickFeedback = document.getElementById("quick-feedback");

    dom.crayonTray = document.getElementById("crayon-tray");

    dom.optionsDialog = document.getElementById("options-dialog");
    dom.pictureChoices = document.getElementById("picture-choices");
    dom.modeChoices = document.getElementById("mode-choices");
    dom.btnApplyOptions = document.getElementById("btn-apply-options");

    dom.resetDialog = document.getElementById("reset-dialog");
    dom.btnConfirmReset = document.getElementById("btn-confirm-reset");

    dom.victoryDialog = document.getElementById("victory-dialog");
    dom.victoryTitle = document.getElementById("victory-title");
    dom.victorySubtitle = document.getElementById("victory-subtitle");
    dom.victoryStats = document.getElementById("victory-stats");
    dom.btnVictoryAdmire = document.getElementById("btn-victory-admire");
    dom.btnVictorySave = document.getElementById("btn-victory-save");
    dom.btnVictoryFresh = document.getElementById("btn-victory-fresh");
    dom.btnVictoryOther = document.getElementById("btn-victory-other");
  }

  function init() {
    try {
      global.localStorage.removeItem("color_by_math_v1");
    } catch (e) {
      // Ignore storage failures
    }
    cacheDom();
    buildSvgDefs();
    const restored = loadState();
    if (!restored) {
      generateFreshProblems(false);
    }
    bindEvents();
    renderPictureSvg();
    renderAll();
  }

  document.addEventListener("DOMContentLoaded", init);
})(window);
