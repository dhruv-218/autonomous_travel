const express = require('express');
const router = express.Router();
const { chat } = require('../services/geminiClient');

// POST /api/chat
router.post('/', async (req, res) => {
    try {
        const { message, history = [] } = req.body;

        if (!message || message.trim() === '') {
            return res.status(400).json({ error: 'Message is required' });
        }

        const response = await chat(history, message.trim());
        res.json(response);
    } catch (error) {
        console.error('Chat route error:', error);
        res.status(500).json({
            message: "I'm experiencing a temporary issue. Please try again in a moment.",
            action: null,
            error: error.message
        });
    }
});

module.exports = router;
