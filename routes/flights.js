const express = require('express');
const router = express.Router();
const { searchFlights } = require('../services/amadeusClient');

// POST /api/search/flights
router.post('/flights', async (req, res) => {
    try {
        const params = req.body;
        const results = await searchFlights(params);
        res.json({ success: true, data: results });
    } catch (error) {
        console.error('Flight search error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
