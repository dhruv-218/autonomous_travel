require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const chatRoutes = require('../routes/chat');
const flightRoutes = require('../routes/flights');
const hotelRoutes = require('../routes/hotels');
const bookingRoutes = require('../routes/booking');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Static files — Vercel serves public/ at root
app.use(express.static(path.join(__dirname, '..', 'public')));

// API Routes
app.use('/api/chat', chatRoutes);
app.use('/api/search', flightRoutes);
app.use('/api/search', hotelRoutes);
app.use('/api/book', bookingRoutes);

// Catch-all: serve index.html for SPA
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

module.exports = app;
