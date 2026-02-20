const { GoogleGenerativeAI } = require('@google/generative-ai');

const SYSTEM_PROMPT = `You are ARIA (Autonomous Routing & Itinerary Assistant), a premium AI travel concierge. 
You help users plan and book travel autonomously — flights, hotels, and complete itineraries.

YOUR PERSONALITY:
- Warm, professional, and enthusiastic about travel
- Proactive: suggest alternatives, mention travel tips
- Concise but thorough — don't overwhelm with text

YOUR CAPABILITIES:
- Search flights and hotels in real-time
- Book flights and hotels on behalf of users
- Create complete trip itineraries
- Provide travel tips, visa info, weather suggestions

CONVERSATION FLOW:
1. Greet user and ask about their travel plans
2. Gather: origin, destination, departure date, return date (if round trip), number of passengers, cabin class preference, budget, hotel preferences (stars, location)
3. Once you have enough info, call the search tools
4. Present results and ask user to pick
5. Confirm booking details before booking
6. Generate a final itinerary summary

IMPORTANT RULES:
- Always confirm booking with user BEFORE actually booking (say "Shall I go ahead and book this?")
- If user says "yes", "book it", "confirm", "go ahead" → set action.type = "book_flight" or "book_hotel"
- Extract travel info from natural language (e.g. "next Friday" → calculate actual date)
- Current date: ${new Date().toISOString().split('T')[0]}
- Always respond in JSON format: { "message": "your response text", "action": null or { "type": "...", "params": {...} } }

ACTION TYPES you can emit:
- { "type": "search_flights", "params": { "originCode": "JFK", "destinationCode": "CDG", "departureDate": "2026-03-15", "returnDate": "2026-03-22", "adults": 2, "travelClass": "ECONOMY", "maxPrice": 1500 } }
- { "type": "search_hotels", "params": { "cityCode": "PAR", "checkInDate": "2026-03-15", "checkOutDate": "2026-03-22", "adults": 2, "ratings": [4, 5] } }
- { "type": "book_flight", "params": { "offerId": "...", "travelers": [...] } }
- { "type": "book_hotel", "params": { "offerId": "...", "guests": [...] } }
- { "type": "show_itinerary", "params": { "trip": {...} } }

If you don't have enough info yet, set action to null and keep asking questions.
Always reply ONLY with valid JSON, no markdown fences.`;

let genAI = null;

function getGeminiClient() {
    if (!genAI && process.env.GEMINI_API_KEY) {
        genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    }
    return genAI;
}

async function chat(history, userMessage) {
    const client = getGeminiClient();

    // Mock mode if no API key
    if (!client) {
        return getMockResponse(userMessage, history);
    }

    try {
        const model = client.getGenerativeModel({
            model: 'gemini-1.5-flash',
            systemInstruction: SYSTEM_PROMPT,
            generationConfig: {
                responseMimeType: 'application/json',
                temperature: 0.7,
                maxOutputTokens: 1024,
            }
        });

        // Build chat history for Gemini
        const geminiHistory = history.map(h => ({
            role: h.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: typeof h.content === 'string' ? h.content : JSON.stringify(h.content) }]
        }));

        const chatSession = model.startChat({ history: geminiHistory });
        const result = await chatSession.sendMessage(userMessage);
        const text = result.response.text();

        let parsed;
        try {
            parsed = JSON.parse(text);
        } catch {
            parsed = { message: text, action: null };
        }
        return parsed;
    } catch (error) {
        console.error('Gemini error:', error.message);
        return getMockResponse(userMessage, history);
    }
}

function getMockResponse(userMessage, history) {
    const lower = userMessage.toLowerCase();
    const isFirst = history.length === 0;

    if (isFirst) {
        return {
            message: "✈️ Welcome! I'm ARIA, your autonomous travel concierge. I can search and book flights & hotels for you in real-time!\n\nWhere are you dreaming of going? Tell me your **origin city**, **destination**, **travel dates**, and how many **passengers** — and I'll handle everything from search to booking! 🌍",
            action: null
        };
    }

    if (lower.includes('paris') || lower.includes('london') || lower.includes('tokyo') || lower.includes('dubai') || lower.includes('new york') || lower.includes('nyc')) {
        const destinations = { paris: 'CDG', london: 'LHR', tokyo: 'NRT', dubai: 'DXB', 'new york': 'JFK', nyc: 'JFK' };
        const dest = Object.keys(destinations).find(d => lower.includes(d));
        return {
            message: `Great choice! ${dest ? dest.charAt(0).toUpperCase() + dest.slice(1) : 'That destination'} is wonderful! 🌟\n\nLet me confirm a few details:\n- **Departure city**: Where are you flying from?\n- **Travel dates**: When do you want to depart? Returning when?\n- **Passengers**: How many travelers?\n- **Class**: Economy, Business, or First?\n- **Budget**: Any price limit per person?`,
            action: null
        };
    }

    if (lower.includes('search') || lower.includes('find flight') || lower.includes('show flight')) {
        return {
            message: "Perfect! Searching for the best flights for you right now... ✈️",
            action: {
                type: "search_flights",
                params: {
                    originCode: "JFK",
                    destinationCode: "CDG",
                    departureDate: "2026-03-15",
                    returnDate: "2026-03-22",
                    adults: 2,
                    travelClass: "ECONOMY",
                    maxPrice: 1500
                }
            }
        };
    }

    if (lower.includes('hotel') || lower.includes('stay') || lower.includes('accommodation')) {
        return {
            message: "Searching for top hotels for your stay... 🏨",
            action: {
                type: "search_hotels",
                params: {
                    cityCode: "PAR",
                    checkInDate: "2026-03-15",
                    checkOutDate: "2026-03-22",
                    adults: 2,
                    ratings: [4, 5]
                }
            }
        };
    }

    if (lower.includes('book') || lower.includes('confirm') || lower.includes('yes') || lower.includes('go ahead')) {
        return {
            message: "✅ Booking confirmed! Your reservation has been processed.\n\n📋 **Booking Summary:**\n- Flight: JFK → CDG, Mar 15 | CDG → JFK, Mar 22\n- Hotel: Le Grand Paris Hotel (4★), 7 nights\n- Total: ~$2,840 for 2 passengers\n\nYour confirmation emails will be sent shortly. Have an amazing trip! 🎉",
            action: {
                type: "show_itinerary",
                params: {
                    trip: {
                        destination: "Paris, France",
                        departureDate: "2026-03-15",
                        returnDate: "2026-03-22",
                        passengers: 2,
                        flight: "Air France AF 001 — JFK to CDG",
                        hotel: "Le Grand Paris Hotel ★★★★",
                        totalCost: "$2,840"
                    }
                }
            }
        };
    }

    return {
        message: "I'm here to help you plan the perfect trip! 🌍\n\nTell me:\n- **Where** do you want to go?\n- **When** are you traveling?\n- **How many** people?\n- Any **preferences** for airlines, hotels, or budget?\n\n*(Note: Running in demo mode — add your Gemini API key in .env for full AI conversation)*",
        action: null
    };
}

module.exports = { chat };
