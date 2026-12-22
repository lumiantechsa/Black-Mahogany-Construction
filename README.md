# Black Mahogany Construction: Operations Portal

A working demonstration of a construction management system. It follows a job from enquiry to delivery, with the focus on material sourcing, supplier comparison, estimating and procurement. Developed by Lumina Tech.

> **Fictional demonstration data.** All customers, suppliers, prices and projects are invented. Emails, WhatsApp messages, calls, payments, supplier websites and purchase orders are simulated. Nothing is sent, paid or ordered. Sign-in is also simulated and is not production security.

## Run it locally

You need Node.js 20.9 or later (22 recommended).

```bash
npm install
```

```bash
cp .env.example .env.local
```

```bash
npm run dev
```

Open http://localhost:3000, choose a role and select **Enter Demo**. Add your key to `.env.local` to turn on the AI features.

## Deploy to Railway

`railway.json` holds the build, start and health check settings. No database or volume is needed.

1. In Railway, create a new project and choose **Deploy from GitHub repo**. Select this repository. Keep it separate from any other project.
2. Open the service's **Variables** tab and add `OPENAI_API_KEY`.
3. Deploy. Railway sets `PORT` for you.
4. Under **Settings**, **Networking**, generate a domain.
5. Sign in, open **Settings**, **Demonstration**, and select **Check connection**. It should report that AI is available.

Run one instance. The AI request limits are held in memory, so each extra instance has its own count.

## Variables

| Variable | Needed | Default | Purpose |
|---|---|---|---|
| `OPENAI_API_KEY` | For AI features | none | Used only on the server |
| `OPENAI_MODEL` | No | `gpt-5.6-terra` | Model for all AI tasks |
| `OPENAI_FAST_MODEL` | No | same as above | Model for assistant conversations |
| `OPENAI_REASONING_EFFORT` | No | `low` | `low`, `medium`, `high` or `none` |
| `OPENAI_BASE_URL` | No | OpenAI | Used by the tests |
| `AI_RATE_LIMIT_PER_MINUTE` | No | `40` | AI requests per client address |
| `AI_DAILY_LIMIT` | No | `1500` | AI requests per day for the whole server |

If your OpenAI account does not have the default model, set `OPENAI_MODEL` to one it does have.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build`, `npm run start` | Production build and server |
| `npm run seed` | Checks the demonstration data and prints the record counts |
| `npm run typecheck`, `npm run lint` | Code checks |
| `npm test` | Unit tests |
| `npm run test:e2e` | Browser tests, using a local stand-in for OpenAI |

The first browser test run needs `npx playwright install chromium`, or set `E2E_CHROMIUM` to an installed Chromium.

## How it is built

- **Next.js, React, TypeScript and Tailwind CSS**, deployed as one Node service.
- **Data** lives in the browser's local storage, and uploaded files in IndexedDB. Each browser has its own copy. **Settings**, **Demonstration**, **Reset data** restores the original records.
- **Costs** are calculated by the application (`src/lib/engines`). AI explains the figures and never calculates them.
- **AI** requests go through `src/app/api/ai/[task]`. The server checks the request origin and size, applies the limits, and accepts only answers that match a fixed format. Requests ask OpenAI not to store the response.
- **Documents** are read by `src/app/api/documents/extract` and not kept on the server. Their text is treated as untrusted.

| Folder | Contents |
|---|---|
| `src/app/(app)` | One folder per module |
| `src/lib/store` | Records, workflow rules and permissions |
| `src/lib/data` | Fictional seed data and simulated calls and replies |
| `src/lib/demo` | The 27 guided steps |
| `src/lib/server` | OpenAI client, AI tasks, limits and document reading |
| `tests` | Unit and browser tests |

## Before real use

This is a sales demonstration. A production version needs real user accounts, a shared database, server-side permissions, backups, and agreed integrations for email, WhatsApp, payments and supplier prices.

See [DEMO_GUIDE.md](DEMO_GUIDE.md) for the presentation and [IMPLEMENTATION_SUMMARY.md](IMPLEMENTATION_SUMMARY.md) for what was built and tested.
