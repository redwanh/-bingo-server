const bingo = require('../utils/bingo');

class CardGenerator {
  static generateGrid() {
    return bingo.generateGrid();
  }

  static generateColumn(min, max, hasFreeSpace = false) {
    return bingo.generateColumn(min, max, hasFreeSpace);
  }

  static generateCard(serialNumber) {
    return {
      cardId: `BINGO-${Date.now().toString(36)}-${serialNumber.toString(36).toUpperCase()}`,
      serialNumber,
      grid: this.generateGrid(),
      isUsed: false,
      isBlocked: false
    };
  }

  static displayCard(grid) {
    let out = ' B   I   N   G   O\n-------------------\n';
    for (let r = 0; r < 5; r++) {
      for (let c of bingo.COLUMNS) {
        const n = grid[c][r].number;
        out += n === 0 ? 'FREE ' : `${n.toString().padStart(2)}  `;
      }
      out += '\n';
    }
    return out;
  }

  static getBingoLetter(number) {
    return bingo.getBingoLetter(number);
  }

  static shuffleArray(arr) {
    return bingo.shuffle(arr);
  }
}

module.exports = CardGenerator;
