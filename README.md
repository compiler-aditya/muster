# Muster

**The group chat admin you never have to be.**

Say what your group needs in one sentence. Muster makes the poll, the guest list and the bring list, then chases whoever hasn't answered and posts the result.

> "Plan dinner Saturday at 7, Thai or pizza" becomes four cards: a poll, who's in, a bring list and a countdown.

## What works today

- **Landing page** with live, tappable cards.
- **Live demo board** (`/demo`) with all 13 kinds of cards: poll, when works, wheel, who's in, countdown, bring list, to-dos, itinerary, split costs, note, question, check-in, photo wall.
- **One-sentence planner.** Type (or speak) a sentence, check the drafted cards in an editable preview, then post. Works with no AI key through a built-in rules planner, and uses AI when a key is set.
- **Automations** (`/demo/log`): nudge only the people who haven't answered, close polls and announce the winner (a tie becomes a wheel), day-before reminders, and a weekly recap.
- **Mobile friendly**: one column, bottom sheets, a fixed ask bar.

The demo keeps its data in your browser. Sign-in, shared groups and real emails are the next step. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the design, the system architecture and the roadmap.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000.

| Script | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm test` | Unit tests for the planner, reducer and automations |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript |

## AI planner (optional)

Copy `.env.example` to `.env.local` and set `AI_GATEWAY_API_KEY` to let a model draft the cards. Without it, the rules planner handles every sentence in the browser.

## Stack

Next.js (App Router) · React · TypeScript · Tailwind CSS · AI SDK · Zod · Vitest

## Renaming

The product name lives in one file: `src/lib/brand.ts`.

## Credit

Inspired by [OurSpaces](https://github.com/thomasnguyen/ourspaces-app) (MIT).
