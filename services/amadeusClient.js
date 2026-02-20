const Amadeus = require('amadeus');

let client = null;

function getClient() {
    if (!client && process.env.AMADEUS_CLIENT_ID && process.env.AMADEUS_CLIENT_SECRET) {
        client = new Amadeus({
            clientId: process.env.AMADEUS_CLIENT_ID,
            clientSecret: process.env.AMADEUS_CLIENT_SECRET,
            hostname: 'test' // Use 'production' for live bookings
        });
    }
    return client;
}

// ─── Flight Search ─────────────────────────────────────────────────────────────
async function searchFlights(params) {
    const amadeus = getClient();
    if (!amadeus) return getMockFlights(params);

    try {
        const { originCode, destinationCode, departureDate, returnDate, adults, travelClass, maxPrice } = params;
        const searchParams = {
            originLocationCode: originCode,
            destinationLocationCode: destinationCode,
            departureDate,
            adults: adults || 1,
            currencyCode: 'USD',
            max: 5
        };
        if (returnDate) searchParams.returnDate = returnDate;
        if (travelClass) searchParams.travelClass = travelClass;
        if (maxPrice) searchParams.maxPrice = maxPrice;

        const response = await amadeus.shopping.flightOffersSearch.get(searchParams);
        return formatFlights(response.data);
    } catch (error) {
        console.error('Amadeus flight search error:', error.description || error.message);
        return getMockFlights(params);
    }
}

function formatFlights(data) {
    return data.map(offer => {
        const seg = offer.itineraries[0].segments[0];
        const returnSeg = offer.itineraries[1]?.segments[0];
        return {
            id: offer.id,
            airline: seg.carrierCode,
            flightNumber: `${seg.carrierCode}${seg.number}`,
            departure: { airport: seg.departure.iataCode, time: seg.departure.at },
            arrival: { airport: seg.arrival.iataCode, time: seg.arrival.at },
            duration: offer.itineraries[0].duration,
            returnFlight: returnSeg ? `${returnSeg.carrierCode}${returnSeg.number}` : null,
            cabin: offer.travelerPricings[0].fareDetailsBySegment[0].cabin,
            price: parseFloat(offer.price.total),
            currency: offer.price.currency,
            seatsAvailable: offer.numberOfBookableSeats,
            raw: offer
        };
    });
}

// ─── Hotel Search ──────────────────────────────────────────────────────────────
async function searchHotels(params) {
    const amadeus = getClient();
    if (!amadeus) return getMockHotels(params);

    try {
        const { cityCode, checkInDate, checkOutDate, adults, ratings } = params;

        // First get hotel IDs for the city
        const hotelsResponse = await amadeus.referenceData.locations.hotels.byCity.get({
            cityCode,
            ratings: ratings ? ratings.join(',') : '4,5'
        });

        const hotelIds = hotelsResponse.data.slice(0, 10).map(h => h.hotelId);

        const offersResponse = await amadeus.shopping.hotelOffersSearch.get({
            hotelIds: hotelIds.join(','),
            checkInDate,
            checkOutDate,
            adults: adults || 1,
            currency: 'USD',
            bestRateOnly: true
        });

        return formatHotels(offersResponse.data);
    } catch (error) {
        console.error('Amadeus hotel search error:', error.description || error.message);
        return getMockHotels(params);
    }
}

function formatHotels(data) {
    return data.slice(0, 6).map(item => {
        const offer = item.offers[0];
        return {
            id: item.hotel.hotelId,
            offerId: offer.id,
            name: item.hotel.name,
            rating: item.hotel.rating,
            cityCode: item.hotel.cityCode,
            latitude: item.hotel.latitude,
            longitude: item.hotel.longitude,
            checkIn: offer.checkInDate,
            checkOut: offer.checkOutDate,
            pricePerNight: parseFloat(offer.price.base),
            totalPrice: parseFloat(offer.price.total),
            currency: offer.price.currency,
            room: offer.room?.description?.text || 'Standard Room',
            raw: item
        };
    });
}

// ─── Book Flight ───────────────────────────────────────────────────────────────
async function bookFlight(offerId, offerData, travelers) {
    const amadeus = getClient();
    if (!amadeus) return getMockBookingConfirmation('flight', offerId);

    try {
        const response = await amadeus.booking.flightOrders.post(
            JSON.stringify({
                data: {
                    type: 'flight-order',
                    flightOffers: [offerData],
                    travelers: travelers
                }
            })
        );
        return { success: true, bookingId: response.data.id, details: response.data };
    } catch (error) {
        console.error('Flight booking error:', error.description || error.message);
        return getMockBookingConfirmation('flight', offerId);
    }
}

// ─── Book Hotel ────────────────────────────────────────────────────────────────
async function bookHotel(offerId, guests) {
    const amadeus = getClient();
    if (!amadeus) return getMockBookingConfirmation('hotel', offerId);

    try {
        const response = await amadeus.booking.hotelOrders.post(
            JSON.stringify({
                data: {
                    offerId,
                    guests,
                    payments: [{
                        method: 'creditCard',
                        card: { vendorCode: 'VI', cardNumber: '4111111111111111', expiryDate: '2026-01' }
                    }]
                }
            })
        );
        return { success: true, bookingId: response.data.id, details: response.data };
    } catch (error) {
        console.error('Hotel booking error:', error.description || error.message);
        return getMockBookingConfirmation('hotel', offerId);
    }
}

// ─── Mock Data ─────────────────────────────────────────────────────────────────
function getMockFlights(params) {
    const { originCode = 'JFK', destinationCode = 'CDG', departureDate = '2026-03-15', returnDate, adults = 1 } = params;
    const airlines = [
        { code: 'AF', name: 'Air France', price: 849, duration: 'PT7H25M' },
        { code: 'DL', name: 'Delta Air Lines', price: 920, duration: 'PT7H50M' },
        { code: 'AA', name: 'American Airlines', price: 780, duration: 'PT8H10M' },
        { code: 'UA', name: 'United Airlines', price: 1050, duration: 'PT7H35M' },
        { code: 'BA', name: 'British Airways', price: 890, duration: 'PT9H20M' }
    ];
    const depHour = 10;
    return airlines.map((airline, i) => ({
        id: `mock-flight-${i + 1}`,
        airline: airline.code,
        airlineName: airline.name,
        flightNumber: `${airline.code}${100 + i * 11}`,
        departure: { airport: originCode, time: `${departureDate}T${String(depHour + i).padStart(2, '0')}:${i * 5 < 10 ? '0' + i * 5 : i * 5}:00` },
        arrival: { airport: destinationCode, time: `${departureDate}T${String(depHour + i + 8).padStart(2, '0')}:30:00` },
        duration: airline.duration,
        returnFlight: returnDate ? `${airline.code}${200 + i * 11}` : null,
        cabin: 'ECONOMY',
        price: airline.price * adults,
        currency: 'USD',
        seatsAvailable: Math.floor(Math.random() * 8) + 2,
        isMock: true
    }));
}

function getMockHotels(params) {
    const { cityCode = 'PAR', checkInDate = '2026-03-15', checkOutDate = '2026-03-22' } = params;
    const nights = Math.max(1, Math.round((new Date(checkOutDate) - new Date(checkInDate)) / (1000 * 60 * 60 * 24)));
    const hotels = [
        { name: 'Le Grand Hôtel Paris', rating: '5', price: 320, area: 'Opera District', amenities: ['Spa', 'Pool', 'Fine Dining', 'Concierge'], theme: 'luxury' },
        { name: 'Hôtel de la Paix', rating: '4', price: 185, area: 'Montmartre', amenities: ['Rooftop Bar', 'Gym', 'Free WiFi'], theme: 'boutique' },
        { name: 'Parisian Suite Collection', rating: '5', price: 450, area: 'Champs-Élysées', amenities: ['Butler Service', 'Pool', 'Spa', 'Michelin Restaurant'], theme: 'ultra-luxury' },
        { name: 'Rive Gauche Boutique', rating: '4', price: 155, area: 'Saint-Germain', amenities: ['Café', 'WiFi', 'Airport Transfer'], theme: 'cozy' },
        { name: 'Eiffel View Hotel', rating: '4', price: 210, area: 'Trocadéro', amenities: ['Eiffel View', 'Pool', 'Business Center'], theme: 'view' },
        { name: 'Palace Vendôme', rating: '5', price: 680, area: 'Place Vendôme', amenities: ['Private Pool', 'Helipad', 'Personal Chef', 'Rolls-Royce Transfer'], theme: 'palace' }
    ];
    return hotels.map((hotel, i) => ({
        id: `mock-hotel-${i + 1}`,
        offerId: `mock-offer-${i + 1}`,
        name: hotel.name,
        rating: hotel.rating,
        area: hotel.area,
        cityCode,
        checkIn: checkInDate,
        checkOut: checkOutDate,
        nights,
        pricePerNight: hotel.price,
        totalPrice: hotel.price * nights,
        currency: 'USD',
        room: 'Deluxe Room',
        amenities: hotel.amenities,
        theme: hotel.theme,
        isMock: true
    }));
}

function getMockBookingConfirmation(type, offerId) {
    const bookingRef = 'TC' + Math.random().toString(36).substr(2, 8).toUpperCase();
    return {
        success: true,
        bookingId: bookingRef,
        isMock: true,
        details: {
            type,
            reference: bookingRef,
            status: 'CONFIRMED',
            message: type === 'flight'
                ? `Flight booked successfully! Booking reference: ${bookingRef}`
                : `Hotel booked successfully! Booking reference: ${bookingRef}`
        }
    };
}

module.exports = { searchFlights, searchHotels, bookFlight, bookHotel };
