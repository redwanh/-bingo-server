const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const Game = require('../models/Game');
const User = require('../models/User');
const { parsePage, buildPageMeta } = require('../utils/pagination');
const {
    playerGamesQuery,
    getUserWins,
    baseHistoryEntry,
    buildStats,
    publicUser,
} = require('../utils/gameHistory');

// ============================================
// GET /api/user-game-history/all
// ============================================
router.get('/all', protect, async (req, res) => {
    try {
        const { page, limit, skip } = parsePage(req.query, 50);

        const games = await Game.find({})
            .sort({ endTime: -1, createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean();

        const total = await Game.countDocuments({});

        const formattedGames = games.map(game => ({
            _id: game._id,
            gameId: game.gameId,
            gameNumber: game.gameNumber,
            roomId: game.roomId,
            status: game.status,
            prizePool: game.prizePool || 0,
            totalCards: game.totalCards || 0,
            playerCount: game.players?.length || 0,
            winners: game.winners || [],
            winnerCount: game.winners?.length || 0,
            startTime: game.startTime,
            endTime: game.endTime,
            createdAt: game.createdAt
        }));

        res.json({
            success: true,
            pagination: buildPageMeta(page, limit, total),
            games: formattedGames
        });
    } catch (error) {
        console.error('Error in /all:', error);
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// ============================================
// GET /api/user-game-history/user/:userId
// ============================================
router.get('/user/:userId', protect, async (req, res) => {
    try {
        const userId = req.params.userId;

        const games = await Game.find(playerGamesQuery(userId, { status: 'completed' }))
            .sort({ endTime: -1, createdAt: -1 })
            .limit(20)
            .lean();

        let user = null;
        try {
            user = await User.findById(userId).select('fullName phone username');
        } catch (e) {
            console.log('⚠️ User fetch failed:', e.message);
        }

        const history = games.map(game => ({
            ...baseHistoryEntry(game, getUserWins(game, userId)),
            prizePool: game.prizePool || 0
        }));

        res.json({
            success: true,
            user: publicUser(user, userId),
            stats: buildStats(history, games.length),
            history
        });
    } catch (error) {
        console.error('❌ CRITICAL ERROR in /user:', error);
        console.error('❌ Error stack:', error.stack);
        res.status(500).json({
            success: false,
            message: error.message,
            stack: error.stack
        });
    }
});

// ============================================
// GET /api/user-game-history/stats/:userId
// ============================================
router.get('/stats/:userId', protect, async (req, res) => {
    try {
        const userId = req.params.userId;

        const games = await Game.find(playerGamesQuery(userId, { status: 'completed' })).lean();
        const history = games.map(game => baseHistoryEntry(game, getUserWins(game, userId)));

        res.json({
            success: true,
            stats: buildStats(history, games.length)
        });
    } catch (error) {
        console.error('Error in /stats:', error);
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// ============================================
// GET /api/user-game-history/recent/:userId
// ============================================
router.get('/recent/:userId', protect, async (req, res) => {
    try {
        const userId = req.params.userId;
        const limit = parseInt(req.query.limit) || 10;

        const games = await Game.find(playerGamesQuery(userId))
            .sort({ endTime: -1, createdAt: -1 })
            .limit(limit)
            .lean();

        const history = games.map(game => ({
            ...baseHistoryEntry(game, getUserWins(game, userId)),
            prizePool: game.prizePool || 0
        }));

        res.json({
            success: true,
            total: history.length,
            history
        });
    } catch (error) {
        console.error('Error in /recent:', error);
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

module.exports = router;