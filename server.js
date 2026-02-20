require('dotenv').config();
const express = require('express');
const cors = require('cors');
const session = require('express-session');
const path = require('path');

const chatRoutes = require('./routes/chat');
const flightRoutes = require('./routes/flights');
const hotelRoutes = require('./routes/hotels');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  secret: process.env.SESSION_SECRET || 'travel-secret-2024',
  resave: false,
  saveUninitialized: true,
  cookie: { secure: false, maxAge: 24 * 60 * 60 * 1000 } // 24 hours
}));

// API Routes
app.use('/api/chat', chatRoutes);
app.use('/api/search', flightRoutes);
app.use('/api/search', hotelRoutes);

// Booking routes
const bookingRoutes = require('./routes/booking');
app.use('/api/book', bookingRoutes);

// Catch-all: serve index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`\n🌍 Autonomous Travel Concierge running at http://localhost:${PORT}`);
  console.log(`📋 API Keys Status:`);
  console.log(`   Gemini AI:    ${process.env.GEMINI_API_KEY ? '✅ Configured' : '⚠️  Missing — using mock mode'}`);
  console.log(`   Amadeus:      ${process.env.AMADEUS_CLIENT_ID ? '✅ Configured' : '⚠️  Missing — using mock mode'}\n`);
});

module.exports = app;
