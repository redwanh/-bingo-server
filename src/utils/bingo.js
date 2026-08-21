// Shared bingo primitives: number ranges, shuffling and card grid generation.

const COLUMNS = ['B', 'I', 'N', 'G', 'O'];

const COLUMN_RANGES = {
  B: [1, 15],
  I: [16, 30],
  N: [31, 45],
  G: [46, 60],
  O: [61, 75],
};

const MAX_NUMBER = 75;
const FREE_SPACE_ROW = 2;

// Fisher-Yates, shuffles in place and returns the same array
const shuffle = (array) => {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
};

const shuffledNumbers = (max = MAX_NUMBER) =>
  shuffle(Array.from({ length: max }, (_, i) => i + 1));

const uniqueNumbersInRange = (min, max, count) => {
  const nums = new Set();
  while (nums.size < count) nums.add(Math.floor(Math.random() * (max - min + 1)) + min);
  return Array.from(nums);
};

const generateColumn = (min, max, hasFreeSpace = false) => {
  const cells = uniqueNumbersInRange(min, max, 5).map((number) => ({ number, isMarked: false }));
  if (hasFreeSpace) cells[FREE_SPACE_ROW] = { number: 0, isMarked: true };
  return cells;
};

const generateGrid = () => {
  const grid = {};
  for (const col of COLUMNS) {
    const [min, max] = COLUMN_RANGES[col];
    grid[col] = generateColumn(min, max, col === 'N');
  }
  return grid;
};

const getBingoLetter = (number) => {
  if (number <= 15) return 'B';
  if (number <= 30) return 'I';
  if (number <= 45) return 'N';
  if (number <= 60) return 'G';
  return 'O';
};

const isFreeSpace = (col, row) => col === 'N' && row === FREE_SPACE_ROW;

module.exports = {
  COLUMNS,
  COLUMN_RANGES,
  MAX_NUMBER,
  FREE_SPACE_ROW,
  shuffle,
  shuffledNumbers,
  uniqueNumbersInRange,
  generateColumn,
  generateGrid,
  getBingoLetter,
  isFreeSpace,
};
