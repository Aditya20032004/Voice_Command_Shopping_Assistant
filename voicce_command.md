# Master Prompt for GitHub Copilot — Voice Command Shopping Assistant

Paste this into Copilot Chat (Agent mode, if available) inside an empty folder, or use it as your first prompt when scaffolding a new Next.js project.

---

## PROMPT START

Build a "Voice Command Shopping Assistant" web app using **Next.js 14 (App Router)** and **JavaScript** (not TypeScript, keep it simple). It must be deployable for free on **Vercel** and usable by anyone visiting the live URL, not just me locally.

### Core concept
A shopping list app controlled by voice, using the browser's built-in Web Speech API for voice recognition, and an LLM API (Groq, free tier, OpenAI-compatible endpoint) for parsing natural language into structured actions.

### Tech stack (use exactly this, don't substitute)
- Next.js 14 App Router, plain JavaScript
- Web Speech API (`webkitSpeechRecognition` / `SpeechRecognition`) for voice input, client-side only
- A Next.js API route (`app/api/parse-command/route.js`) that calls the Groq API server-side (key read from `process.env.GROQ_API_KEY`, never exposed to the client)
- `localStorage` for persisting the shopping list per browser (no database, no auth)
- Plain CSS (or Tailwind if you prefer, your choice) — keep the UI minimal and mobile-first
- No TensorFlow, no custom ML — use the LLM call for all NLP/categorization/suggestion logic

### Features to implement

**1. Voice input**
- A single prominent "🎤 Tap to Speak" button (never auto-start listening on page load)
- Use `SpeechRecognition` with `continuous: false`, `interimResults: true` for live partial transcript feedback
- Support a language selector dropdown (at least English + Hindi) that sets `recognition.lang`
- If `SpeechRecognition` is unsupported (Safari/iOS), show a text input fallback with a note: "Voice not supported in this browser — type your command instead"

**2. Command parsing (server-side API route)**
- `POST /api/parse-command` accepts `{ text: string, existingList: array }`
- Calls Groq's chat completion endpoint (model: `llama-3.1-8b-instant` or similar free-tier model) with a system prompt instructing it to return **strict JSON only**, shaped like:
```json
{
  "action": "add | remove | update_quantity | search",
  "item": "string",
  "quantity": number,
  "category": "dairy | produce | snacks | beverages | household | other",
  "substitute_suggestion": "string or null",
  "note": "string or null"
}
```
- Parse the LLM's JSON response safely (strip markdown code fences if present, wrap in try/catch, return a clear error JSON on failure)

**3. Shopping list management (client-side, localStorage)**
- Add / remove / update quantity based on the parsed action
- Group and display items by category
- Show a toast/banner confirming each recognized action (e.g. "✅ Added 2 bottles of water to Beverages")
- Persist list across page reloads via `localStorage`, load it on mount with `useEffect`

**4. Smart suggestions**
- After each successful add, make a second lightweight LLM call (or piggyback on the same response) to optionally suggest one substitute or related item, and display it as a dismissible suggestion chip (e.g. "Suggestion: try almond milk instead?")
- Hardcode a small static array of 5–6 "seasonal/on sale" items and display 2 as rotating suggestions on the list page (no need for a live external API for this)

**5. Voice-activated search / filtering**
- Support commands like "find toothpaste under $5" or "search organic apples" — parse into `{ action: "search", item, maxPrice }` and filter a small hardcoded product catalog (array of ~15 fake products with name, brand, price, category) client-side, displaying matches

**6. UI/UX requirements**
- Minimalist single-page layout: mic button at top, live transcript below it, shopping list grouped by category below that, suggestions as small chips
- Loading spinner/state while waiting on the API response after speech is recognized
- Clear error states: mic permission denied, no speech detected, API/network failure — all shown as a small inline message, never a silent failure
- Fully responsive, optimized for mobile portrait view first

### Error handling requirements
- Wrap all `fetch` calls in try/catch with user-visible fallback messages
- Handle empty/garbled transcript gracefully ("Didn't catch that, try again")
- Handle Groq API failures/rate limits with a friendly message, not a raw error dump

### Deliverables to generate
1. Full working Next.js project structure
2. `.env.local.example` file showing `GROQ_API_KEY=your_key_here`
3. A `README.md` including:
   - Project overview and features implemented
   - Setup instructions (clone, `npm install`, add env var, `npm run dev`)
   - Deployment instructions for Vercel (env var setup in Vercel dashboard)
   - Known limitations (Safari voice support, localStorage-only persistence, no multi-user sync)
   - A "Brief write-up of approach" section, max 200 words, explaining the architectural choices (Web Speech API instead of custom ASR, LLM API instead of custom NLP training, localStorage instead of DB) and why they fit an 8-hour scope
4. Basic inline code comments explaining non-obvious parts (especially the speech recognition event handling and the JSON-parsing safety net around the LLM response)

### Constraints
- Keep total custom code minimal — favor the Web Speech API and the LLM API doing the heavy lifting over hand-rolled logic
- No paid services, no services requiring a credit card for the free tier
- Must run with zero configuration beyond one environment variable (`GROQ_API_KEY`)
- Must deploy cleanly on Vercel free tier with no serverless function timeout issues (keep LLM prompts short, `max_tokens` low)

Generate the project now, file by file, starting with `package.json` and the folder structure, then the API route, then the main page component, then the README.

## PROMPT END

---

### How to use this
1. Get a free Groq API key at console.groq.com before you start
2. Create an empty folder, open it in VS Code with Copilot enabled
3. Paste the prompt above into Copilot Chat (Agent/Edit mode works best since it can create multiple files)
4. Once scaffolded: `npm install`, add your key to `.env.local`, `npm run dev` to test locally
5. Push to GitHub, import into Vercel, add `GROQ_API_KEY` in Vercel's Environment Variables settings, deploy

If Copilot generates something incomplete (common with the API route or the JSON parsing), follow up with a targeted prompt like: "Show me just the `/api/parse-command/route.js` file, make sure it strips markdown fences from the Groq response before JSON.parse and handles malformed JSON with a fallback error object."