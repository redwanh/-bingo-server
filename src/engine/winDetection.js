// Shared win detection for fast bingo cards.
// Returns { type, cells } for the first win found, otherwise null.

const { COLUMNS, isFreeSpace } = require('../utils/bingo');

const detectWinFromSet = (card, drawnSet) => {
  const isCovered = (col, row) => isFreeSpace(col, row) || drawnSet.has(card.grid[col][row].number);

  for (let row = 0; row < 5; row++) {
    if (COLUMNS.every((col) => isCovered(col, row))) {
      return { type: 'line', cells: COLUMNS.map((col) => ({ col, row })) };
    }
  }

  for (const col of COLUMNS) {
    if ([0, 1, 2, 3, 4].every((row) => isCovered(col, row))) {
      return { type: 'line', cells: [0, 1, 2, 3, 4].map((row) => ({ col, row })) };
    }
  }

  if (COLUMNS.every((col, i) => isCovered(col, i))) {
    return { type: 'line', cells: COLUMNS.map((col, i) => ({ col, row: i })) };
  }
  if (COLUMNS.every((_, i) => isCovered(COLUMNS[4 - i], i))) {
    return { type: 'line', cells: COLUMNS.map((col, i) => ({ col, row: 4 - i })) };
  }

  const corners = [
    { col: 'B', row: 0 },
    { col: 'O', row: 0 },
    { col: 'B', row: 4 },
    { col: 'O', row: 4 },
  ];
  if (corners.every(({ col, row }) => drawnSet.has(card.grid[col][row].number))) {
    return { type: 'four_corners', cells: corners };
  }

  return null;
};

const detectWin = (card, drawnNumbers) =>
  detectWinFromSet(card, new Set(drawnNumbers.map((d) => d.number)));

module.exports = { detectWin, detectWinFromSet };
