(function (global) {
  "use strict";

  const MATH_MODES = [
    {
      id: "homework",
      label: "Classic Worksheet",
      shortLabel: "Classic",
      description: "Exact addition facts from the turkey worksheet",
    },
    {
      id: "addition",
      label: "Fresh Addition",
      shortLabel: "Addition (+)",
      description: "New single-digit addition facts (sums 2–18)",
    },
    {
      id: "subtraction",
      label: "Subtraction",
      shortLabel: "Subtraction (−)",
      description: "Take-away facts matching the color key",
    },
    {
      id: "mixed",
      label: "Mixed + & −",
      shortLabel: "Mixed (+ / −)",
      description: "A playful mix of addition and subtraction",
    },
    {
      id: "multiplication",
      label: "Multiplication",
      shortLabel: "Multiply (×)",
      description: "Single-digit times tables (2×2 to 9×9)",
    },
  ];

  function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function enumerateAdditionPairs(target) {
    const pairs = [];
    for (let a = 1; a <= 9; a += 1) {
      const b = target - a;
      if (b >= 1 && b <= 9) {
        pairs.push({ a, op: "+", b, answer: target });
      }
    }
    return pairs;
  }

  function enumerateSubtractionPairs(target) {
    const pairs = [];
    for (let b = 1; b <= 9; b += 1) {
      const a = target + b;
      if (a <= 24) {
        pairs.push({ a, op: "-", b, answer: target });
      }
    }
    return pairs;
  }

  function enumerateMultiplicationPairs(target) {
    const pairs = [];
    for (let a = 2; a <= 9; a += 1) {
      if (target % a === 0) {
        const b = target / a;
        if (b >= 2 && b <= 9) {
          pairs.push({ a, op: "*", b, answer: target });
        }
      }
    }
    return pairs;
  }

  function formatOpSymbol(op) {
    if (op === "-") return "−";
    if (op === "*") return "×";
    return "+";
  }

  function problemKey(prob) {
    return `${prob.a}${prob.op}${prob.b}`;
  }

  function buildProblemPool(target, mathMode) {
    if (mathMode === "addition") {
      return enumerateAdditionPairs(target);
    }
    if (mathMode === "subtraction") {
      return enumerateSubtractionPairs(target);
    }
    if (mathMode === "multiplication") {
      return enumerateMultiplicationPairs(target);
    }
    // mixed
    return enumerateAdditionPairs(target).concat(enumerateSubtractionPairs(target));
  }

  function evaluateProblem(prob) {
    if (prob.op === "+") return prob.a + prob.b;
    if (prob.op === "-") return prob.a - prob.b;
    if (prob.op === "*") return prob.a * prob.b;
    return NaN;
  }

  function generateProblemsForPicture(picture, mathMode) {
    const Palette = global.ColorByMath.Palette;
    const effectiveMode =
      mathMode === "homework" && picture.id !== "turkey" ? "addition" : mathMode;

    const problemsByRegion = Object.create(null);

    if (effectiveMode === "homework" && picture.id === "turkey") {
      picture.regions.forEach((region) => {
        const hw = region.homework;
        problemsByRegion[region.id] = {
          a: hw.a,
          op: hw.op,
          b: hw.b,
          answer: evaluateProblem(hw),
          colorId: region.colorId,
        };
      });
      return { effectiveMode, problemsByRegion };
    }

    // Group regions by color so targets are distributed evenly across each crayon's numbers
    const regionsByColor = Object.create(null);
    picture.regions.forEach((region) => {
      if (!regionsByColor[region.colorId]) {
        regionsByColor[region.colorId] = [];
      }
      regionsByColor[region.colorId].push(region);
    });

    const usedProblemKeys = new Set();

    Object.keys(regionsByColor).forEach((colorId) => {
      const regions = shuffle(regionsByColor[colorId]);
      const targets = Palette.getNumbersForMode(colorId, effectiveMode);
      if (!targets.length) return;

      const shuffledTargets = shuffle(targets);
      regions.forEach((region, idx) => {
        const target = shuffledTargets[idx % shuffledTargets.length];
        let pool = buildProblemPool(target, effectiveMode);

        // For mixed mode, encourage ~50/50 split of + and -
        if (effectiveMode === "mixed") {
          const preferSub = idx % 2 === 1;
          const preferred = pool.filter((p) => (preferSub ? p.op === "-" : p.op === "+"));
          if (preferred.length > 0) {
            pool = preferred;
          }
        }

        const fresh = pool.filter((p) => !usedProblemKeys.has(problemKey(p)));
        const chosen = fresh.length > 0 ? pickRandom(fresh) : pickRandom(pool);
        usedProblemKeys.add(problemKey(chosen));

        problemsByRegion[region.id] = {
          a: chosen.a,
          op: chosen.op,
          b: chosen.b,
          answer: chosen.answer,
          colorId: region.colorId,
        };
      });
    });

    return { effectiveMode, problemsByRegion };
  }

  global.ColorByMath = global.ColorByMath || {};
  global.ColorByMath.MathEngine = {
    MATH_MODES,
    randomInt,
    formatOpSymbol,
    evaluateProblem,
    generateProblemsForPicture,
  };
})(window);
