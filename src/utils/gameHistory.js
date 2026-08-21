// Shared helpers for building per-user game history and statistics.

const mongoose = require('mongoose');

const idOf = (value) => value?.toString() || value?._id?.toString() || '';

// Player ids are stored as both strings and ObjectIds across collections,
// so queries have to match either representation.
const userIdVariants = (userId) => {
  const variants = [userId];
  try {
    variants.push(new mongoose.Types.ObjectId(userId));
  } catch (e) {
    // not a valid ObjectId, string match only
  }
  return variants;
};

const playerGamesQuery = (userId, extra = {}) => ({
  'players.userId': { $in: userIdVariants(userId) },
  ...extra,
});

const getUserWins = (game, userId) =>
  (game.winners || []).filter((w) => idOf(w.userId) === userId);

const findPlayerEntry = (game, userId) =>
  (game.players || []).find((p) => idOf(p.userId) === userId);

const sumWonAmount = (wins) => wins.reduce((sum, w) => sum + (w.prizeAmount || 0), 0);

// Common shape shared by fast bingo and main bingo history entries
const baseHistoryEntry = (game, wins) => ({
  gameId: game.gameId || 'N/A',
  gameNumber: game.gameNumber || 0,
  status: game.status || 'unknown',
  playerCount: game.players?.length || 0,
  endTime: game.endTime,
  createdAt: game.createdAt,
  isWinner: wins.length > 0,
  wonAmount: sumWonAmount(wins),
});

const buildStats = (history, totalGames) => {
  const gamesWon = history.filter((g) => g.isWinner).length;
  return {
    totalGames,
    gamesWon,
    totalWon: history.reduce((sum, g) => sum + (g.wonAmount || 0), 0),
    winRate: totalGames > 0 ? (gamesWon / totalGames) * 100 : 0,
  };
};

const publicUser = (user, fallbackId) =>
  user
    ? {
        _id: user._id,
        fullName: user.fullName || 'Unknown',
        phone: user.phone || 'N/A',
        username: user.username || 'N/A',
      }
    : { _id: fallbackId, fullName: 'Unknown User', phone: 'N/A', username: 'N/A' };

module.exports = {
  userIdVariants,
  playerGamesQuery,
  getUserWins,
  findPlayerEntry,
  sumWonAmount,
  baseHistoryEntry,
  buildStats,
  publicUser,
};
