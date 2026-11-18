# CampusGuide AI

A conversational chatbot that answers questions about the PDF books/documents you
drop into the `document/` folder.

- **Frontend:** React 19 + Vite + Tailwind CSS 4
- **Backend:** Express 5, `pdf-parse`, Google Gemini (`@google/genai`)

## How it answers

1. On startup the backend reads every `.pdf` in `document/` (or a remote
   `PDF_SOURCE_URL`) and checks that each file is a valid PDF under 10 MB.
2. **Gemini mode** (recommended): when a real `GEMINI_API_KEY` is set, the full
   PDF text is sent to Gemini with a conversational system prompt, so it can
   answer open-ended questions about characters, plot, chapters, quotes, themes,
   and details.
3. **Offline mode**: with no API key, the backend builds a searchable index of
   the PDF (chapters + sentences), ranks passages with TF-IDF / phrase matching,
   and answers with cited excerpts. It also handles summaries, chapter lookups,
   and "who are the characters" questions.

## Setup

```bash
npm install
```

Create a `.env` file in the project root:

```ini
GEMINI_API_KEY=your_real_key_here
GEMINI_MODEL=gemini-3.1-flash-lite
# Optional: answer from a hosted PDF instead of the document/ folder
PDF_SOURCE_URL=
# Optional
PORT=3001
```

> Without a valid key the app still works, but answers come from offline passage
> search rather than full conversational reasoning.

## Run

```bash
npm run dev      # starts API + web together
```

Then open the URL Vite prints (usually http://localhost:5173).

Other scripts:

```bash
npm run server   # API only (http://127.0.0.1:3001)
npm run dev:web  # web only
npm run build
npm run lint
```

## API

- `GET /api/health` — loaded documents, answer mode, health.
- `POST /api/chat` — `{ message, history }` → `{ reply, mode, documents }`.

## Adding books

Drop more `.pdf` files into `document/`. The index refreshes automatically
(cached for 5 minutes; the cache invalidates when file names/sizes change).
