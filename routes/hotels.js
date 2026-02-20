const express = require('express');
const router = express.Router();
const { searchHotels } = require('../services/amadeusClient');

// POST /api/search/hotels
router.post('/hotels', async (req, res) => {
    try {
        const params = req.body;
        const results = await searchHotels(params);
        res.json({ success: true, data: results });
    } catch (error) {
        console.error('Hotel search error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
