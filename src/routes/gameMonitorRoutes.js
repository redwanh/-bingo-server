const express = require('express');
const router = express.Router();
const Game = require('../models/Game');
const { protect, authorize } = require('../middleware/auth');
const { parsePage, buildPageInfo } = require('../utils/pagination');

// Get active game status
router.get('/active', protect, authorize('admin','superadmin'), async (req, res) => {
  const games = await Game.find({ status: { $ne: 'completed' } })
    .select('gameId gameNumber roomId status playerCount totalCards prizePool startTime timerStartedAt')
    .sort({ createdAt: -1 });
  res.json({ success: true, games });
});

// Get game history
router.get('/history', protect, authorize('admin','superadmin'), async (req, res) => {
  const { page, limit, skip } = parsePage(req.query);
  const games = await Game.find({ status: 'completed' })
    .select('gameId gameNumber roomId status playerCount totalCards prizePool winners commission startTime endTime')
    .sort({ endTime: -1 })
    .skip(skip)
    .limit(limit);
  const total = await Game.countDocuments({ status: 'completed' });
  res.json({ success: true, games, pagination: buildPageInfo(page, limit, total) });
});

// Get game details
router.get('/:gameId', protect, authorize('admin','superadmin'), async (req, res) => {
  const game = await Game.findOne({ gameId: req.params.gameId }).populate('winners.userId', 'fullName phone');
  res.json({ success: true, game });
});

module.exports = router;
