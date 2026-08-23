# Voice Command Shopping Assistant

Minimal Next.js 14 app that lets users manage a shopping list via voice using the Web Speech API and a Groq LLM parsing API.

Setup

1. Install dependencies:

```bash
npm install
```

2. Add your Groq API key in `.env.local` using `.env.local.example` as a template.
	- If you use Groq's OpenAI-compatible endpoint, also set `GROQ_API_URL` in `.env.local` (e.g. `https://api.groq.com/v1`).

3. Run locally:

```bash
npm run dev
```

Deployment

- Deploy to Vercel, set `GROQ_API_KEY` in the environment variables.

Limitations

- Voice recognition depends on browser support (no Safari iOS support for Web Speech API)
- Persistence is localStorage-only

Brief write-up of approach (max 200 words)

This project uses the browser Web Speech API for client-side voice capture and a server-side LLM parsing endpoint to convert natural language commands into strict JSON actions. This keeps the app lightweight and compatible with Vercel serverless functions while offloading NLP complexity to the LLM. `localStorage` is used to persist user lists without a database, appropriate for a single-user demo scope. The architecture minimizes custom ML, reduces infra overhead, and fits an 8-hour implementation window.
