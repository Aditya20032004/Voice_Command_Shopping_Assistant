# Voice Command Shopping Assistant

Voice Command Shopping Assistant is a Next.js shopping helper that turns spoken or typed requests into shopping-list actions. It combines browser speech recognition, an LLM-powered parser, and lightweight persistence so users can manage a list with natural language instead of manual form entry.

## What it does

The app listens for commands like “add two milk to dairy”, “remove soap”, or “find apples under five dollars”, then converts them into structured shopping-list updates. It also lets users type commands directly, which makes the experience usable even when microphone access is unavailable.

## Core features

- Voice input powered by the Web Speech API.
- Typed command fallback for browsers or devices without reliable microphone support.
- LLM-based command parsing that converts free-form language into strict JSON actions.
- Add, remove, update quantity, and search flows for shopping items.
- Category-aware items such as dairy, produce, snacks, beverages, household, and other.
- Seasonal suggestions based on the current month and a curated seasonal catalog.
- Stock warnings for seasonal items when inventory is low or unavailable.
- Local persistence through `localStorage`.
- Optional KV-backed sync so the same shopping list can be restored across sessions.
- Friendly microphone and recognition error handling.

## Why this project is novel

The novelty is in the interaction model rather than in a large custom model. Instead of building a heavy NLP pipeline, the app uses the browser’s speech engine for capture and an LLM only for intent parsing. That keeps the system simple, fast to prototype, and cheap to run.

It also blends three useful layers into one flow:

1. Human-friendly input through voice or text.
2. Model-assisted parsing into deterministic shopping actions.
3. Context-aware shopping help through seasonal recommendations, stock hints, and catalog search.

That combination makes the assistant feel smarter than a standard checklist app while staying lightweight enough for a small demo or hackathon project.

## Tech Stack

- Next.js 14
- React 18
- Web Speech API
- Groq-compatible parsing endpoint
- Vercel KV for optional sync
- Browser `localStorage` for local persistence

## Setup

1. Install dependencies:

```bash
npm install
```

2. Add your Groq API key in `.env.local` using `.env.local.example` as a template.
   - If you use Groq's OpenAI-compatible endpoint, also set `GROQ_API_URL` in `.env.local`.

3. Run the app locally:

```bash
npm run dev
```

## Usage

- Click the microphone button and speak a shopping command.
- Or type the command into the text box and send it.
- Review the live shopping list, suggested items, and seasonal picks.
- Add, update, search, or remove items using plain language.

## Deployment

- Deploy to Vercel or any Next.js-compatible host.
- Set `GROQ_API_KEY` in the deployment environment.
- Set `GROQ_API_URL` if you are using a custom Groq-compatible base URL.

## Notes

- Browser speech recognition depends on platform support.
- The app is designed as a lightweight single-user demo, so local persistence is the default.
