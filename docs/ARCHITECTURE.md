# Muster: design, workflow and architecture

Muster is a shared planning board for a group of friends, a family, a team or a trip.
You say what the group needs in one sentence. Muster drafts the right cards (a poll, a guest list, a bring list), you check them, and everyone sees them. Then Muster does the follow-up: it nudges only the people who haven't answered, closes polls on time, sends the day-before reminder and writes a weekly recap.

This document covers the product workflow, the design system, how the code is built today, and the plan for real multi-user groups.

## 1. Product workflow

### The weekly loop

| Day | Who | What happens |
|---|---|---|
| Mon | You | One sentence: "Plan dinner Saturday at 7, Thai or pizza." Four cards are drafted, you check them and tap Post. |
| Tue | Muster | **Nudge.** Two people haven't voted. Only they get an email. |
| Thu | Muster | **Result.** The poll closes at its deadline. Everyone hears "Thai wins, 4 to 2". A tie becomes a wheel. |
| Fri | Muster | **Reminder.** "Saturday at 7", plus what is still unclaimed on the bring list. |
| Sun | Muster | **Recap.** Up to five lines: what was decided, what's next, who still owes an answer. |

### The board

Cards are sorted into four sections, in this order:

1. **Pinned**: up to three cards, pinned for everyone.
2. **Needs you**: cards waiting on *your* answer (an unanswered poll, an unclaimed to-do, a note you haven't acknowledged).
3. **On the board**: everything else that is still live.
4. **Done**: closed polls, spun wheels, finished to-do lists, past events.

The section a card is in is computed from its state and the viewer, never stored. See `sections()` in `src/lib/selectors.ts`.

### The thirteen cards

| Group | Card | What people do with it |
|---|---|---|
| Decide | Poll | Vote for one option. Closes at a deadline. |
| Decide | When works | Tap every date that works. The best one is flagged. |
| Decide | Wheel | One spin picks a name. |
| Plan | Who's in | I'm in / Maybe / Can't. |
| Plan | Countdown | A ticket counting down to the event. |
| Plan | Bring list | Claim an item, or add one. |
| Plan | To-dos | Claim and tick off tasks. |
| Plan | Itinerary | A timed schedule. |
| Plan | Split costs | Add what you paid. Muster works out who pays whom. |
| Keep in touch | Note | An announcement with a "Got it" receipt. |
| Keep in touch | Question | Everyone answers. You see others' answers after yours. |
| Keep in touch | Check-in | A daily streak grid for a challenge. |
| Keep in touch | Photo wall | Everyone's photos in one place. |

### Rules the AI lives by

These are enforced in code, not left to a prompt:

- **You see it first.** Every draft opens as an editable preview (`DraftSheet`). Nothing is posted until you tap Post.
- **It never invents people.** The model only writes words. Names on a wheel come from the real member list or the real Yes list, filled in by `materialize()`.
- **It doesn't nag everyone.** A nudge goes only to people who haven't answered, at most once a day per card (`nudges()` in `automations.ts`).

## 2. Design system

The look is "paper and ink": a warm paper background, ink outlines, hard offset shadows, cobalt for actions and a yellow highlighter for emphasis. All tokens live in `src/app/globals.css` under `@theme`.

| Token | Value | Used for |
|---|---|---|
| `paper` | `#fbf6ec` | Page background |
| `ink` | `#1d1b18` | Text, borders, shadows |
| `cobalt` | `#2b4bee` | Primary buttons, selected state, links |
| `highlight` | `#ffe45c` | Highlighter, "Needs you", notes |
| `done` | `#1f9d6b` | Winners, finished items |
| `danger` | `#c8372d` | Destructive actions |
| `muted` | `#6b655c` | Secondary text |
| `sand` | `#efeae0` | Fills (poll bars, totals) |

- **Type:** Fraunces (display, 700 to 800) for headings and card titles. DM Sans for everything else.
- **Surfaces:** `.paper-card` is a white card with a 1.5px ink border, 16px radius and a `3px 3px 0` hard shadow.
- **Labels:** `.stamp` is the small uppercase tag naming a card's kind or status.
- **Motion:** cards "land" (`animate-land`), checks "pop", sheets slide up on phones and in from the right on desktop. All motion is disabled under `prefers-reduced-motion`.

**Mobile first.** The board is one column on phones and two from 768px. The ask bar is fixed to the bottom with safe-area padding. Detail and draft views are bottom sheets on phones and side panels on desktop. Inputs use 16px text so iOS doesn't zoom.

The product name lives in one file, `src/lib/brand.ts`.

## 3. Architecture today

The first version is a complete product loop that runs in the browser: landing page, live demo board, the planner, and the automations. There are no accounts and no database yet. The code is shaped so adding them does not mean a rewrite.

```
src/
  app/
    page.tsx              Landing page
    demo/                 The live demo board and its log
    groups/               "Start your group" (accounts are the next step)
    api/plan/route.ts     POST: sentence in, draft cards out (AI, optional)
  components/
    cards/                The 13 cards
    board/                Board, ask bar, draft preview, sheets, log
    landing/              Hero phone, live preview cards
    ui/                   Avatar, Sheet, Logo
  lib/
    types.ts              The data model
    reducer.ts            Every change to a group, as a pure function
    selectors.ts          Derived state: needs-you, tallies, settle-up
    automations.ts        Nudge, result, reminder, recap
    planner/              Sentence to draft cards (rules + AI schema)
    store.tsx             Browser store (localStorage, tab sync)
    seed.ts               The demo group
```

### 3.1 Data model

A `Group` has `members`, an ordered list of `cards` and a `log` of what the automations did. `Card` is a discriminated union of the thirteen kinds, each with its own state (votes, picks, claims, expenses). See `src/lib/types.ts`.

### 3.2 One write path: actions and a reducer

Every change is an `Action` such as `poll.vote`, `bring.claim` or `cards.post`, applied by one pure function:

```ts
reduce(group: Group, action: Action): Group
```

The reducer validates every write: you can't vote on a closed poll, take someone else's bring item, pin a fourth card or spin a wheel twice. An invalid or stale action returns the same group. New ids arrive on the action, so the reducer is deterministic.

This is the most important design decision. Because the reducer is pure and shared, the same code will run:

- in the browser today (the demo),
- on the server later, inside a transaction, as the authority,
- in the browser again, for instant optimistic updates.

### 3.3 The planner: one sentence to cards

```
sentence ──> POST /api/plan ──(AI configured?)── yes ──> model writes a PlanDraft (zod-validated)
                 │                                  │
                 no / error                         │
                 ▼                                  ▼
        rules planner (in the browser) ──> PlanDraft ──> DraftSheet (edit) ──> materialize() ──> cards.post
```

- A **draft** (`planner/schema.ts`) holds only words: titles, option labels, dates. It has no ids, no votes and no member ids.
- The **AI planner** (`api/plan/route.ts`) uses the AI SDK with structured output through the Vercel AI Gateway. It is optional. Without a key the route answers `plan: null`.
- The **rules planner** (`planner/rules.ts`) is deterministic and runs in the browser, where the user's clock and timezone are correct. It is the fallback, so the feature works offline and never fails because a provider is down or out of credits.
- **`materialize()`** turns a draft into real cards. Code assigns ids, sets the creator, fills wheels from real members, and defaults a poll's deadline to two hours before the event.

### 3.4 Automations as pure functions

`chase(group, now)` and `recap(group, now)` return the `Action[]` they want applied. They don't touch storage or send email themselves. In the demo a button runs them. On a server a scheduled job runs them every 15 minutes and an email sender consumes the log entries they produce. Calling `chase` twice is safe: a card remembers when it was last nudged (`nudgedAt`) and reminded (`remindedAt`).

### 3.5 The browser store

`GroupProvider` (`store.tsx`) holds the group, persists it to `localStorage`, syncs between tabs through the `storage` event, and exposes `dispatch(action)`. It loads after mount, because the saved group and the clock only exist in the browser, and components that read it sit inside `<WhenReady>`.

### 3.6 Tests

`npm test` runs unit tests for the planner, the reducer, the selectors and the automations (`src/lib/__tests__`). The logic is pure, so the tests need no browser.

## 4. System design for real groups (next)

This is the proposed design for accounts and shared groups. The provider choices are recommendations to confirm before anything is provisioned.

```
 Phone / browser                       Server                               Outside
┌───────────────────┐  action   ┌──────────────────────────┐
│ Board (React)     │ ────────> │ mutation: applyAction    │
│ optimistic reduce │           │  1. check membership     │
│                   │ <──────── │  2. reduce() in a txn    │
│ live query        │  new state│  3. save group + action  │
└───────────────────┘           └──────────────────────────┘
        │ sentence                         ▲
        ▼                                  │ actions
┌───────────────────┐           ┌──────────────────────────┐   emails   ┌────────┐
│ /api/plan (AI)    │           │ scheduled tick, 15 min   │ ─────────> │ Email  │
│ rate limited      │           │  chase() per group       │            │ sender │
└───────────────────┘           │  weekly recap()          │            └────────┘
                                └──────────────────────────┘
```

### Components

| Need | Recommendation | Why |
|---|---|---|
| Data, live updates, scheduled jobs, photo storage | **Convex** | One mutation per action maps directly onto `reduce()`. Queries are live, so every phone updates without extra plumbing. Cron and file storage are built in. |
| Sign-in | Convex Auth or Clerk (Google + email link) | Low friction for friends joining from a link. |
| Email | Resend | Nudges, results, reminders, recaps. |
| Hosting and AI | Vercel + AI Gateway | Already how the app is built. |

An alternative is Postgres (Neon) with Drizzle, Vercel Schedules for the tick and polling or WebSockets for updates. It works, but has more moving parts for the same result.

### Tables

- `users`: id, name, email, avatar colour.
- `groups`: id, name, emoji, createdBy.
- `memberships`: groupId, userId, role, notification preferences.
- `invites`: groupId, token (random, expiring), createdBy.
- `cards`: groupId, kind, state (the same shape as `Card`), order.
- `log`: groupId, kind, text, emails, cardId.
- `actions` (optional): an append-only audit trail of applied actions.

### Rules

- **Authorisation on every action.** The server checks the caller is a member of the group and sets `actor` itself. The client never chooses who it is acting as.
- **Server is the authority.** The client applies `reduce()` optimistically, then the server's result replaces it.
- **Idempotent automations.** The tick claims a card (`nudgedAt`) in the same transaction that writes the log entry, so two overlapping ticks can't double-send.
- **Quiet hours and opt-out.** Nudges respect a per-member "don't email me" setting and local night-time.
- **Protect the AI endpoint.** `/api/plan` gets sign-in, per-user rate limits and a spend cap before it is public. Input is already capped at 400 characters and the output is schema-validated.
- **Privacy.** Only first names are sent to the model, never emails or card contents beyond the one sentence.

## 5. Roadmap

1. **Accounts and real groups**: sign-in, create a group, invite by link, the server-backed store.
2. **Real automations**: the 15-minute tick and email delivery.
3. **Board polish**: drag to reorder, edit a posted card, a thread of comments per card, photo lightbox.
4. **Reach people where they are**: web push, then a WhatsApp or Telegram bot that posts cards into the chat.
5. **Launch hardening**: rate limits, bot protection, analytics, error monitoring.

## 6. What is not built yet

- Sign-in, shared groups and invites. `/groups` says so plainly.
- Real email. The demo's log counts emails that would be sent and says they are simulated.
- Drag to reorder and editing a card after it is posted.
- The demo's photos are illustrated placeholders. Uploaded photos are shrunk and kept in the browser only.
