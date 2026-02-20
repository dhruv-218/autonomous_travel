/**
 * cards.js — Renders flight, hotel, and itinerary cards in the chat feed
 */

const AIRLINE_NAMES = {
    AF: 'Air France', DL: 'Delta Air Lines', AA: 'American Airlines',
    UA: 'United Airlines', BA: 'British Airways', EK: 'Emirates',
    LH: 'Lufthansa', QR: 'Qatar Airways', SQ: 'Singapore Airlines',
    TK: 'Turkish Airlines', CX: 'Cathay Pacific', JL: 'Japan Airlines'
};

const HOTEL_THEMES = {
    luxury: ['linear-gradient(135deg, #1a1240 0%, #2d1b69 100%)', '#c4b3ff'],
    boutique: ['linear-gradient(135deg, #0d2137 0%, #1e4480 100%)', '#93c5fd'],
    'ultra-luxury': ['linear-gradient(135deg, #1a0d00 0%, #7c2d12 100%)', '#fed7aa'],
    cozy: ['linear-gradient(135deg, #0d1a0d 0%, #14532d 100%)', '#86efac'],
    view: ['linear-gradient(135deg, #0d1a2d 0%, #1e3a5f 100%)', '#7dd3fc'],
    palace: ['linear-gradient(135deg, #1a1200 0%, #78350f 100%)', '#fde68a']
};

function formatTime(dateStr) {
    if (!dateStr) return '--:--';
    const d = new Date(dateStr);
    if (isNaN(d)) return dateStr.split('T')[1]?.slice(0, 5) || '--:--';
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
}

function formatDate(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d)) return dateStr;
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function parseDuration(dur) {
    if (!dur) return '';
    const match = dur.match(/PT(?:(\d+)H)?(?:(\d+)M)?/);
    if (!match) return dur;
    const h = match[1] || '0', m = match[2] || '00';
    return `${h}h ${m}m`;
}

function starString(rating) {
    const n = parseInt(rating) || 3;
    return '★'.repeat(n) + '☆'.repeat(5 - n);
}

// ─────────────────────────────────────────────────
//  FLIGHT CARD
// ─────────────────────────────────────────────────
function renderFlightCard(flight, index) {
    const airlineName = flight.airlineName || AIRLINE_NAMES[flight.airline] || flight.airline;
    const depTime = formatTime(flight.departure?.time);
    const arrTime = formatTime(flight.arrival?.time);
    const depDate = formatDate(flight.departure?.time);
    const duration = parseDuration(flight.duration);
    const price = typeof flight.price === 'number' ? `$${flight.price.toLocaleString()}` : `$${flight.price}`;
    const seats = flight.seatsAvailable || '?';

    const el = document.createElement('div');
    el.className = 'flight-card';
    el.dataset.flightId = flight.id || index;
    el.dataset.flightData = JSON.stringify(flight);

    el.innerHTML = `
    <div class="flight-header">
      <div class="airline-badge">
        <div class="airline-logo">${flight.airline || 'XX'}</div>
        <div>
          <div class="airline-name">${airlineName}</div>
          <div class="flight-number">${flight.flightNumber || ''}</div>
        </div>
      </div>
      <div class="flight-price">
        <div class="price-amount">${price}</div>
        <div class="price-label">per person</div>
      </div>
    </div>
    <div class="flight-route">
      <div class="route-airport">
        <div class="airport-code">${flight.departure?.airport || '---'}</div>
        <div class="airport-time">${depTime}</div>
      </div>
      <div class="route-line">
        <div class="route-duration">${duration}</div>
        <div class="route-bar">
          <div class="route-dot"></div>
          <div class="route-track"></div>
          <div class="route-plane">✈</div>
        </div>
        ${depDate ? `<div class="route-duration" style="font-size:10px">${depDate}</div>` : ''}
      </div>
      <div class="route-airport">
        <div class="airport-code">${flight.arrival?.airport || '---'}</div>
        <div class="airport-time">${arrTime}</div>
      </div>
    </div>
    <div class="flight-footer">
      <div class="cabin-badge">${(flight.cabin || 'ECONOMY').replace(/_/g, ' ')}</div>
      <div class="seats-info"><span>${seats}</span> seats left</div>
    </div>
    ${flight.returnFlight ? `<div style="font-size:11px;color:var(--text-muted);margin-top:8px">↩ Return: ${flight.returnFlight}</div>` : ''}
    <button class="card-action-btn" data-action="select-flight" data-flight-id="${flight.id || index}">
      Select This Flight
    </button>
  `;
    return el;
}

// ─────────────────────────────────────────────────
//  HOTEL CARD
// ─────────────────────────────────────────────────
function renderHotelCard(hotel, index) {
    const theme = HOTEL_THEMES[hotel.theme] || HOTEL_THEMES.boutique;
    const [bgGrad, accentColor] = theme;
    const totalPrice = hotel.totalPrice ? `$${hotel.totalPrice.toLocaleString()}` : '';
    const perNight = hotel.pricePerNight ? `$${hotel.pricePerNight}` : '';
    const nights = hotel.nights || '';
    const amenities = (hotel.amenities || ['WiFi', 'Room Service']).slice(0, 4);

    const el = document.createElement('div');
    el.className = 'hotel-card';
    el.dataset.hotelId = hotel.id || index;
    el.dataset.hotelData = JSON.stringify(hotel);

    el.innerHTML = `
    <div class="hotel-image" style="background:${bgGrad}">
      <div class="hotel-image-overlay" style="background:linear-gradient(to top, rgba(0,0,0,0.6), transparent)"></div>
      <div style="position:relative;z-index:1;font-size:11px;font-weight:600;color:${accentColor};letter-spacing:1px;text-transform:uppercase">
        ${hotel.cityCode || ''}
      </div>
    </div>
    <div class="hotel-info">
      <div class="hotel-name-row">
        <div class="hotel-name">${hotel.name}</div>
        <div class="hotel-stars" style="color:${accentColor};font-size:12px">${starString(hotel.rating)}</div>
      </div>
      <div class="hotel-area">${hotel.area || hotel.cityCode || ''}</div>
      <div class="hotel-amenities">
        ${amenities.map(a => `<span class="amenity-tag">${a}</span>`).join('')}
      </div>
      <div class="hotel-price-row">
        <div>
          <span class="hotel-price">${perNight}</span>
          <span class="hotel-price-night">/night</span>
          ${nights ? `<div class="hotel-total">${totalPrice} total · ${nights} nights</div>` : ''}
        </div>
        <div>
          <span style="font-size:11px;color:var(--text-muted)">${formatDate(hotel.checkIn)} – ${formatDate(hotel.checkOut)}</span>
        </div>
      </div>
      <button class="card-action-btn hotel-btn" data-action="select-hotel" data-hotel-id="${hotel.id || index}">
        Select This Hotel
      </button>
    </div>
  `;
    return el;
}

// ─────────────────────────────────────────────────
//  ITINERARY CARD
// ─────────────────────────────────────────────────
function renderItineraryCard(trip) {
    const el = document.createElement('div');
    el.className = 'itinerary-card';
    el.innerHTML = `
    <div class="itinerary-header">
      <div class="itinerary-icon">🗺️</div>
      <div class="itinerary-title">Your Itinerary is Ready!</div>
    </div>
    <div class="itinerary-grid">
      ${trip.destination ? `<div class="itinerary-item"><div class="itinerary-label">Destination</div><div class="itinerary-value">📍 ${trip.destination}</div></div>` : ''}
      ${trip.departureDate ? `<div class="itinerary-item"><div class="itinerary-label">Departure</div><div class="itinerary-value">📅 ${trip.departureDate}</div></div>` : ''}
      ${trip.returnDate ? `<div class="itinerary-item"><div class="itinerary-label">Return</div><div class="itinerary-value">📅 ${trip.returnDate}</div></div>` : ''}
      ${trip.passengers ? `<div class="itinerary-item"><div class="itinerary-label">Passengers</div><div class="itinerary-value">👤 ${trip.passengers}</div></div>` : ''}
      ${trip.flight ? `<div class="itinerary-item" style="grid-column:span 2"><div class="itinerary-label">Flight</div><div class="itinerary-value">✈️ ${trip.flight}</div></div>` : ''}
      ${trip.hotel ? `<div class="itinerary-item" style="grid-column:span 2"><div class="itinerary-label">Hotel</div><div class="itinerary-value">🏨 ${trip.hotel}</div></div>` : ''}
      ${trip.totalCost ? `<div class="itinerary-item" style="grid-column:span 2;border-top:1px solid rgba(6,214,160,0.2);padding-top:12px;margin-top:4px"><div class="itinerary-label">Total Cost</div><div class="itinerary-value" style="color:var(--accent-teal);font-size:18px;font-family:'Outfit',sans-serif">${trip.totalCost}</div></div>` : ''}
    </div>
    <div style="margin-top:16px;padding:12px;background:rgba(6,214,160,0.08);border-radius:12px;font-size:12px;color:var(--text-secondary);text-align:center">
      🎉 Booking confirmed! Confirmation details have been sent to your email.
    </div>
  `;
    return el;
}

// Expose globally
window.renderFlightCard = renderFlightCard;
window.renderHotelCard = renderHotelCard;
window.renderItineraryCard = renderItineraryCard;
