/**
 * chat.js — Main frontend logic for ARIA Travel Concierge
 * Handles chat flow, API calls, rendering, and booking UI
 */

// ─── State ────────────────────────────────────────────────────────────────────
const state = {
    history: [],           // [{role:'user'|'assistant', content:'...'}]
    selectedFlight: null,  // Currently selected flight offer
    selectedHotel: null,   // Currently selected hotel offer
    tripData: {},          // Accumulated trip information
    pendingBooking: null,  // { type: 'flight'|'hotel', data: ... }
    isLoading: false
};

// ─── DOM References ───────────────────────────────────────────────────────────
const chatFeed = document.getElementById('chatFeed');
const messageInput = document.getElementById('messageInput');
const sendBtn = document.getElementById('sendBtn');
const sidebarToggle = document.getElementById('sidebarToggle');
const sidebar = document.querySelector('.sidebar');
const newTripBtn = document.getElementById('newTripBtn');
const bookingModal = document.getElementById('bookingModal');
const modalClose = document.getElementById('modalClose');
const modalCancel = document.getElementById('modalCancel');
const modalConfirm = document.getElementById('modalConfirm');
const modalTitle = document.getElementById('modalTitle');
const modalBody = document.getElementById('modalBody');
const tripEmpty = document.getElementById('tripEmpty');
const tripDetails = document.getElementById('tripDetails');
const toast = document.getElementById('toast');
const toastMsg = document.getElementById('toastMsg');
const quickSuggestions = document.getElementById('quickSuggestions');
const modeBadge = document.getElementById('modeBadge');

// ─── Helpers ──────────────────────────────────────────────────────────────────
function scrollToBottom() {
    chatFeed.scrollTop = chatFeed.scrollHeight;
}

function autoResizeTextarea() {
    messageInput.style.height = 'auto';
    messageInput.style.height = Math.min(messageInput.scrollHeight, 160) + 'px';
}

function showToast(msg, duration = 3500) {
    toastMsg.textContent = msg;
    toast.classList.remove('hidden');
    setTimeout(() => toast.classList.add('hidden'), duration);
}

function setLoading(loading) {
    state.isLoading = loading;
    sendBtn.disabled = loading;
    messageInput.disabled = loading;
}

function formatBotText(text) {
    // Convert markdown-ish to HTML
    return text
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.*?)\*/g, '<em>$1</em>')
        .replace(/\n/g, '<br>');
}

// ─── Sidebar ──────────────────────────────────────────────────────────────────
sidebarToggle.addEventListener('click', () => {
    sidebar.classList.toggle('collapsed');
});

// ─── Textarea auto-resize + enter to send ─────────────────────────────────────
messageInput.addEventListener('input', autoResizeTextarea);
messageInput.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend();
    }
});

// ─── Quick Suggestions ────────────────────────────────────────────────────────
quickSuggestions.addEventListener('click', e => {
    const chip = e.target.closest('.suggestion-chip');
    if (!chip) return;
    const msg = chip.dataset.msg;
    if (msg) {
        messageInput.value = msg;
        autoResizeTextarea();
        // Hide suggestions after first use
        quickSuggestions.classList.add('hidden');
        handleSend();
    }
});

// ─── Send Button ──────────────────────────────────────────────────────────────
sendBtn.addEventListener('click', handleSend);
newTripBtn.addEventListener('click', resetTrip);

// ─── Message Rendering ────────────────────────────────────────────────────────
function appendUserMessage(text) {
    const wrapper = document.createElement('div');
    wrapper.className = 'message-wrapper user-msg';
    wrapper.innerHTML = `
    <div class="avatar user-avatar">U</div>
    <div class="bubble user-bubble">${formatBotText(text)}</div>
  `;
    chatFeed.appendChild(wrapper);
    scrollToBottom();
}

function appendBotMessage(text, cardsEl = null) {
    const wrapper = document.createElement('div');
    wrapper.className = 'message-wrapper';
    const bubble = document.createElement('div');
    bubble.className = 'bubble bot-bubble';
    bubble.innerHTML = `
    <div class="avatar bot-avatar" style="width:36px;height:36px;flex-shrink:0;border-radius:50%;background:linear-gradient(135deg,#8b5cf6,#3b82f6);display:flex;align-items:center;justify-content:center;font-size:16px;margin-right:0">✈</div>
  `;

    // Use flex layout for avatar + text
    wrapper.innerHTML = `
    <div class="avatar bot-avatar">✈</div>
  `;
    const contentDiv = document.createElement('div');
    contentDiv.style.cssText = 'display:flex;flex-direction:column;gap:12px;max-width:80%';

    const textBubble = document.createElement('div');
    textBubble.className = 'bubble bot-bubble';
    textBubble.innerHTML = formatBotText(text);
    contentDiv.appendChild(textBubble);

    if (cardsEl) {
        contentDiv.appendChild(cardsEl);
    }

    wrapper.appendChild(contentDiv);
    chatFeed.appendChild(wrapper);
    scrollToBottom();
    return contentDiv;
}

function showTyping() {
    const wrapper = document.createElement('div');
    wrapper.className = 'typing-wrapper';
    wrapper.id = 'typingIndicator';
    wrapper.innerHTML = `
    <div class="avatar bot-avatar">✈</div>
    <div class="typing-bubble">
      <div class="typing-dot"></div>
      <div class="typing-dot"></div>
      <div class="typing-dot"></div>
    </div>
  `;
    chatFeed.appendChild(wrapper);
    scrollToBottom();
}

function hideTyping() {
    const el = document.getElementById('typingIndicator');
    if (el) el.remove();
}

// ─── Core Chat Handler ────────────────────────────────────────────────────────
async function handleSend() {
    const text = messageInput.value.trim();
    if (!text || state.isLoading) return;

    // Hide quick suggestions after first message
    quickSuggestions.classList.add('hidden');

    appendUserMessage(text);
    messageInput.value = '';
    messageInput.style.height = 'auto';
    setLoading(true);
    showTyping();

    // Add to history
    state.history.push({ role: 'user', content: text });

    try {
        const response = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: text, history: state.history.slice(-12) })
        });
        const data = await response.json();
        hideTyping();

        const botMessage = data.message || "I'm here to help!";
        state.history.push({ role: 'assistant', content: botMessage });

        // Handle action before rendering cards
        let cardsEl = null;
        if (data.action) {
            cardsEl = await handleAction(data.action);
        }

        appendBotMessage(botMessage, cardsEl);
    } catch (err) {
        hideTyping();
        console.error('Chat error:', err);
        appendBotMessage('Sorry, I had trouble connecting. Please try again! 🔄');
    }

    setLoading(false);
    scrollToBottom();
}

// ─── Action Handler ───────────────────────────────────────────────────────────
async function handleAction(action) {
    const { type, params } = action;

    if (type === 'search_flights') {
        return await searchAndRenderFlights(params);
    }
    if (type === 'search_hotels') {
        return await searchAndRenderHotels(params);
    }
    if (type === 'book_flight' && state.selectedFlight) {
        showBookingModal('flight', state.selectedFlight);
        return null;
    }
    if (type === 'book_hotel' && state.selectedHotel) {
        showBookingModal('hotel', state.selectedHotel);
        return null;
    }
    if (type === 'show_itinerary') {
        const el = document.createElement('div');
        el.appendChild(window.renderItineraryCard(params.trip || state.tripData));
        updateSidebar(params.trip || state.tripData);
        return el;
    }
    return null;
}

// ─── Flight Search & Render ───────────────────────────────────────────────────
async function searchAndRenderFlights(params) {
    try {
        const res = await fetch('/api/search/flights', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(params)
        });
        const data = await res.json();
        if (!data.success || !data.data?.length) return null;

        const grid = document.createElement('div');
        grid.className = 'cards-grid';

        data.data.forEach((flight, i) => {
            const card = window.renderFlightCard(flight, i);
            grid.appendChild(card);
        });

        // Store for booking
        state.lastFlightResults = data.data;

        // Update trip sidebar
        if (params.originCode && params.destinationCode) {
            state.tripData.route = `${params.originCode} → ${params.destinationCode}`;
            state.tripData.departureDate = params.departureDate;
            state.tripData.returnDate = params.returnDate;
            state.tripData.passengers = params.adults;
            updateSidebar(state.tripData);
        }

        // Listen for card actions
        grid.addEventListener('click', e => {
            const btn = e.target.closest('[data-action="select-flight"]');
            if (!btn) return;
            const flightId = btn.dataset.flightId;
            const flight = state.lastFlightResults?.[parseInt(flightId)] || state.lastFlightResults?.find(f => f.id === flightId);
            if (flight) selectFlight(flight, grid);
        });

        return grid;
    } catch (err) {
        console.error('Flight search error:', err);
        return null;
    }
}

function selectFlight(flight, grid) {
    state.selectedFlight = flight;
    grid.querySelectorAll('.flight-card').forEach(c => c.classList.remove('selected'));
    const selectedCard = grid.querySelector(`[data-flight-id="${flight.id}"]`)?.closest('.flight-card');
    if (selectedCard) selectedCard.classList.add('selected');
    showBookingModal('flight', flight);
}

// ─── Hotel Search & Render ────────────────────────────────────────────────────
async function searchAndRenderHotels(params) {
    try {
        const res = await fetch('/api/search/hotels', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(params)
        });
        const data = await res.json();
        if (!data.success || !data.data?.length) return null;

        const grid = document.createElement('div');
        grid.className = 'cards-grid';

        data.data.forEach((hotel, i) => {
            const card = window.renderHotelCard(hotel, i);
            grid.appendChild(card);
        });

        state.lastHotelResults = data.data;

        grid.addEventListener('click', e => {
            const btn = e.target.closest('[data-action="select-hotel"]');
            if (!btn) return;
            const hotelId = btn.dataset.hotelId;
            const hotel = state.lastHotelResults?.[parseInt(hotelId)] || state.lastHotelResults?.find(h => h.id === hotelId);
            if (hotel) selectHotel(hotel, grid);
        });

        return grid;
    } catch (err) {
        console.error('Hotel search error:', err);
        return null;
    }
}

function selectHotel(hotel, grid) {
    state.selectedHotel = hotel;
    grid.querySelectorAll('.hotel-card').forEach(c => c.classList.remove('selected'));
    const selectedCard = grid.querySelector(`[data-hotel-id="${hotel.id}"]`)?.closest('.hotel-card');
    if (selectedCard) selectedCard.classList.add('selected');
    showBookingModal('hotel', hotel);
}

// ─── Booking Modal ────────────────────────────────────────────────────────────
function showBookingModal(type, data) {
    state.pendingBooking = { type, data };

    if (type === 'flight') {
        modalTitle.textContent = '✈️ Confirm Flight Booking';
        const AIRLINE_NAMES = { AF: 'Air France', DL: 'Delta', AA: 'American Airlines', UA: 'United', BA: 'British Airways' };
        modalBody.innerHTML = `
      <div class="modal-detail-row"><span class="modal-detail-label">Airline</span><span class="modal-detail-value">${data.airlineName || AIRLINE_NAMES[data.airline] || data.airline}</span></div>
      <div class="modal-detail-row"><span class="modal-detail-label">Flight</span><span class="modal-detail-value">${data.flightNumber || ''}</span></div>
      <div class="modal-detail-row"><span class="modal-detail-label">Route</span><span class="modal-detail-value">${data.departure?.airport} → ${data.arrival?.airport}</span></div>
      <div class="modal-detail-row"><span class="modal-detail-label">Cabin</span><span class="modal-detail-value">${(data.cabin || 'Economy').replace(/_/g, ' ')}</span></div>
      ${data.returnFlight ? `<div class="modal-detail-row"><span class="modal-detail-label">Return Flight</span><span class="modal-detail-value">${data.returnFlight}</span></div>` : ''}
      <div class="modal-detail-row modal-total-row"><span class="modal-detail-label">Total Price</span><span class="modal-detail-value">$${data.price?.toLocaleString() || '---'}</span></div>
      ${data.isMock ? '<div style="margin-top:12px;padding:10px;background:rgba(245,158,11,0.1);border-radius:8px;font-size:12px;color:var(--accent-gold);text-align:center">⚠️ Demo mode — no real charges will be made</div>' : ''}
    `;
    } else {
        modalTitle.textContent = '🏨 Confirm Hotel Booking';
        modalBody.innerHTML = `
      <div class="modal-detail-row"><span class="modal-detail-label">Hotel</span><span class="modal-detail-value">${data.name}</span></div>
      <div class="modal-detail-row"><span class="modal-detail-label">Location</span><span class="modal-detail-value">${data.area || data.cityCode}</span></div>
      <div class="modal-detail-row"><span class="modal-detail-label">Rating</span><span class="modal-detail-value">${'★'.repeat(parseInt(data.rating) || 4)}</span></div>
      <div class="modal-detail-row"><span class="modal-detail-label">Check-in</span><span class="modal-detail-value">${data.checkIn}</span></div>
      <div class="modal-detail-row"><span class="modal-detail-label">Check-out</span><span class="modal-detail-value">${data.checkOut}</span></div>
      <div class="modal-detail-row"><span class="modal-detail-label">Nights</span><span class="modal-detail-value">${data.nights || '?'}</span></div>
      <div class="modal-detail-row modal-total-row"><span class="modal-detail-label">Total Cost</span><span class="modal-detail-value">$${data.totalPrice?.toLocaleString() || '---'}</span></div>
      ${data.isMock ? '<div style="margin-top:12px;padding:10px;background:rgba(245,158,11,0.1);border-radius:8px;font-size:12px;color:var(--accent-gold);text-align:center">⚠️ Demo mode — no real charges will be made</div>' : ''}
    `;
    }

    bookingModal.classList.remove('hidden');
}

modalClose.addEventListener('click', () => bookingModal.classList.add('hidden'));
modalCancel.addEventListener('click', () => bookingModal.classList.add('hidden'));
bookingModal.addEventListener('click', e => {
    if (e.target === bookingModal) bookingModal.classList.add('hidden');
});

modalConfirm.addEventListener('click', async () => {
    if (!state.pendingBooking) return;
    modalConfirm.disabled = true;
    modalConfirm.innerHTML = '<span>Processing...</span>';

    try {
        const { type, data } = state.pendingBooking;
        let result;

        if (type === 'flight') {
            const res = await fetch('/api/book/flight', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ offerId: data.id, offerData: data.raw || data })
            });
            result = await res.json();
        } else {
            const res = await fetch('/api/book/hotel', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ offerId: data.offerId || data.id })
            });
            result = await res.json();
        }

        bookingModal.classList.add('hidden');

        if (result.success) {
            const ref = result.bookingId || result.details?.reference || 'TRV-XXXX';

            if (type === 'flight') {
                state.tripData.flight = `${data.flightNumber} — ${data.departure?.airport} to ${data.arrival?.airport}`;
                state.tripData.flightRef = ref;
            } else {
                state.tripData.hotel = `${data.name} ★${data.rating}`;
                state.tripData.hotelRef = ref;
                state.tripData.destination = data.area || data.cityCode;
            }

            updateSidebar(state.tripData);
            showToast(`✅ ${type === 'flight' ? 'Flight' : 'Hotel'} booked! Ref: ${ref}`);

            // Bot confirmation message
            const itinEl = document.createElement('div');
            if (state.tripData.flight && state.tripData.hotel) {
                itinEl.appendChild(window.renderItineraryCard({
                    ...state.tripData,
                    totalCost: calculateTotal()
                }));
            }

            appendBotMessage(
                `🎉 **Booking Confirmed!**\n\nYour ${type} has been successfully booked.\n**Reference:** ${ref}\n\n${state.tripData.flight && state.tripData.hotel ? "You've got your complete travel package sorted! 🌍 Have an amazing trip!" : type === 'flight' ? "Now let's find you the perfect hotel! Just say \"find hotels\" to search." : "Your complete trip is all set! Bon voyage! ✈️"}`,
                itinEl.children.length ? itinEl : null
            );
        } else {
            showToast('❌ Booking failed — please try again.', 3000);
        }
    } catch (err) {
        console.error('Booking error:', err);
        showToast('❌ Error processing booking.', 3000);
    }

    modalConfirm.disabled = false;
    modalConfirm.innerHTML = '<span>Confirm Booking</span><span class="btn-icon">🔒</span>';
    state.pendingBooking = null;
});

function calculateTotal() {
    let total = 0;
    if (state.selectedFlight?.price) total += state.selectedFlight.price;
    if (state.selectedHotel?.totalPrice) total += state.selectedHotel.totalPrice;
    return total ? `$${total.toLocaleString()}` : '';
}

// ─── Sidebar Updater ──────────────────────────────────────────────────────────
function updateSidebar(trip) {
    if (!trip || !Object.keys(trip).length) return;
    tripEmpty.classList.add('hidden');
    tripDetails.classList.remove('hidden');

    tripDetails.innerHTML = '';
    const items = [
        { label: 'Route', value: trip.route || (trip.destination ? `→ ${trip.destination}` : null) },
        { label: 'Departure', value: trip.departureDate },
        { label: 'Return', value: trip.returnDate },
        { label: 'Passengers', value: trip.passengers ? `${trip.passengers} traveler${trip.passengers > 1 ? 's' : ''}` : null },
        { label: 'Flight', value: trip.flight, sub: trip.flightRef ? `Ref: ${trip.flightRef}` : null },
        { label: 'Hotel', value: trip.hotel, sub: trip.hotelRef ? `Ref: ${trip.hotelRef}` : null },
    ].filter(i => i.value);

    items.forEach(({ label, value, sub }) => {
        const div = document.createElement('div');
        div.className = 'trip-item';
        div.innerHTML = `
      <div class="trip-item-label">${label}</div>
      <div class="trip-item-value">${value}</div>
      ${sub ? `<div class="trip-item-sub">${sub}</div>` : ''}
    `;
        tripDetails.appendChild(div);
    });
}

// ─── Reset ────────────────────────────────────────────────────────────────────
function resetTrip() {
    state.history = [];
    state.selectedFlight = null;
    state.selectedHotel = null;
    state.tripData = {};
    state.pendingBooking = null;

    chatFeed.innerHTML = '';
    tripEmpty.classList.remove('hidden');
    tripDetails.classList.add('hidden');
    quickSuggestions.classList.remove('hidden');

    // Re-init
    initChat();
}

// ─── Init ─────────────────────────────────────────────────────────────────────
async function initChat() {
    setLoading(true);
    showTyping();

    // Check if API keys are configured
    try {
        const res = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: '__init__', history: [] })
        });
        const data = await res.json();
        hideTyping();

        // Detect mode
        if (data.message && data.message.includes('demo mode')) {
            modeBadge.textContent = '⚠️ Demo Mode';
            document.getElementById('apiStatus').querySelector('.dot').classList.add('warning');
        } else {
            modeBadge.textContent = '🤖 AI Mode';
        }

        appendBotMessage(data.message || "Hello! I'm ARIA, your travel concierge. Where would you like to go?");
        if (data.action) await handleAction(data.action);
    } catch {
        hideTyping();
        appendBotMessage("Hello! I'm **ARIA**, your autonomous travel concierge. ✈️\n\nI can search flights, find hotels, and book your entire trip in minutes!\n\nWhere would you like to go?");
    }

    setLoading(false);
}

// Boot
initChat();
