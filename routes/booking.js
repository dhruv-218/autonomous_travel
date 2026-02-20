const express = require('express');
const router = express.Router();
const { bookFlight, bookHotel } = require('../services/amadeusClient');

// POST /api/book/flight
router.post('/flight', async (req, res) => {
    try {
        const { offerId, offerData, travelers } = req.body;
        const defaultTravelers = travelers || [{
            id: '1',
            dateOfBirth: '1990-01-01',
            name: { firstName: 'JOHN', lastName: 'TRAVELER' },
            gender: 'MALE',
            contact: {
                emailAddress: 'traveler@example.com',
                phones: [{ deviceType: 'MOBILE', countryCallingCode: '1', number: '5551234567' }]
            },
            documents: [{
                documentType: 'PASSPORT',
                birthPlace: 'New York',
                issuanceLocation: 'New York',
                issuanceDate: '2020-01-01',
                number: 'A12345678',
                expiryDate: '2030-01-01',
                issuanceCountry: 'US',
                validityCountry: 'US',
                nationality: 'US',
                holder: true
            }]
        }];
        const result = await bookFlight(offerId, offerData, defaultTravelers);
        res.json(result);
    } catch (error) {
        console.error('Flight booking route error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/book/hotel
router.post('/hotel', async (req, res) => {
    try {
        const { offerId, guests } = req.body;
        const defaultGuests = guests || [{
            tid: 1,
            title: 'MR',
            firstName: 'JOHN',
            lastName: 'TRAVELER',
            phone: '+15551234567',
            email: 'traveler@example.com'
        }];
        const result = await bookHotel(offerId, defaultGuests);
        res.json(result);
    } catch (error) {
        console.error('Hotel booking route error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
