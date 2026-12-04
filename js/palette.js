(function (global) {
  "use strict";

  const CRAYONS = [
    {
      id: "violet",
      name: "Violet",
      fill: "#9065b5",
      fillLight: "#b48dd4",
      fillDark: "#6a428f",
      stroke: "#58337a",
      wrapper: "#7d50a3",
      textOnFill: "#ffffff",
      textHalo: "rgba(44, 21, 66, 0.55)",
      standardNumbers: [7, 16, 18],
      multiplicationNumbers: [16, 18, 27],
    },
    {
      id: "red",
      name: "Red",
      fill: "#e54b38",
      fillLight: "#f47867",
      fillDark: "#ba2d1d",
      stroke: "#9e2416",
      wrapper: "#cc3a28",
      textOnFill: "#ffffff",
      textHalo: "rgba(95, 16, 8, 0.55)",
      standardNumbers: [3, 17],
      multiplicationNumbers: [6, 21],
    },
    {
      id: "yellow",
      name: "Yellow",
      fill: "#f7d44c",
      fillLight: "#fce788",
      fillDark: "#d4ac1a",
      stroke: "#a38108",
      wrapper: "#e3bc29",
      textOnFill: "#2a2006",
      textHalo: "rgba(255, 250, 224, 0.72)",
      standardNumbers: [10, 12],
      multiplicationNumbers: [10, 12, 20],
    },
    {
      id: "blue",
      name: "Blue",
      fill: "#3a82d6",
      fillLight: "#6ca6eb",
      fillDark: "#235da6",
      stroke: "#1b4b8a",
      wrapper: "#2c6ec0",
      textOnFill: "#ffffff",
      textHalo: "rgba(15, 38, 74, 0.55)",
      standardNumbers: [2, 5, 15],
      multiplicationNumbers: [4, 15, 25],
    },
    {
      id: "green",
      name: "Green",
      fill: "#5cae68",
      fillLight: "#87cf90",
      fillDark: "#3a8446",
      stroke: "#2b6b35",
      wrapper: "#499655",
      textOnFill: "#102815",
      textHalo: "rgba(235, 252, 237, 0.7)",
      standardNumbers: [4, 6, 11],
      multiplicationNumbers: [8, 24, 30],
    },
    {
      id: "orange",
      name: "Orange",
      fill: "#f59331",
      fillLight: "#fab76e",
      fillDark: "#ca6c12",
      stroke: "#a35308",
      wrapper: "#de7b1d",
      textOnFill: "#241203",
      textHalo: "rgba(255, 243, 224, 0.72)",
      standardNumbers: [8],
      multiplicationNumbers: [9, 14],
    },
    {
      id: "brown",
      name: "Brown",
      fill: "#9b6b43",
      fillLight: "#bd8e66",
      fillDark: "#704929",
      stroke: "#57371d",
      wrapper: "#805532",
      textOnFill: "#ffffff",
      textHalo: "rgba(52, 30, 12, 0.58)",
      standardNumbers: [9, 13, 14],
      multiplicationNumbers: [28, 32, 36],
    },
  ];

  const CRAYON_BY_ID = Object.create(null);
  CRAYONS.forEach((crayon) => {
    CRAYON_BY_ID[crayon.id] = crayon;
  });

  function getNumbersForMode(crayonId, mathMode) {
    const crayon = CRAYON_BY_ID[crayonId];
    if (!crayon) return [];
    return mathMode === "multiplication"
      ? crayon.multiplicationNumbers
      : crayon.standardNumbers;
  }

  function findCrayonForAnswer(answer, mathMode) {
    const num = Number(answer);
    for (let i = 0; i < CRAYONS.length; i += 1) {
      const nums = getNumbersForMode(CRAYONS[i].id, mathMode);
      if (nums.indexOf(num) !== -1) {
        return CRAYONS[i];
      }
    }
    return null;
  }

  global.ColorByMath = global.ColorByMath || {};
  global.ColorByMath.Palette = {
    CRAYONS,
    CRAYON_BY_ID,
    getNumbersForMode,
    findCrayonForAnswer,
  };
})(window);
