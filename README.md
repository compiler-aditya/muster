# Muster

**The group chat admin you never have to be.**

Say what your group needs in one sentence. Muster makes the poll, the guest list and the bring list, then chases whoever hasn't answered and posts the result.

> "Plan dinner Saturday at 7, Thai or pizza" becomes four cards: a poll, who's in, a bring list and a countdown.

## What works today

- **No landing page.** Opening the site puts you straight on a working board.
- **A board that fits any screen.** Cards flow into as many columns as there is room for: six on a wide monitor, three on a laptop, one list on a phone. Nothing ever scrolls sideways. Drag a card onto another to rearrange them, and the whole group sees the same order.
- **Shared groups with no sign-in.** Start a group and you get a private link. Anyone you send it to types a name and is in. Changes show up on everyone's screen at once.
- **17 kinds of cards**: poll, when works, wheel, who's in, countdown, bring list, to-dos, itinerary, split costs, chip in, rides, place, note, link, question, check-in, photo wall.
- **Say it or type it.** One sentence makes the cards. A single card is posted straight away with an Undo. The same bar answers cards that are already there: "I'm in for Saturday", "vote tacos", "I'll bring drinks".
- **Voice mode.** Press the microphone and just talk. It acts on each sentence, says what it did, and keeps listening until you say "stop". Works in Chrome, Edge and Safari.
- **Quick to add and change.** A searchable menu of card kinds, an editor you can drive from the keyboard, and a pencil on every card to edit it after it's posted. Answers people already gave are kept.
- **Send it to the chat.** Every card has a Share button that writes the message for you and opens WhatsApp, Telegram or the phone's share menu. Once some people have answered, the message becomes a nudge that names who is left.
- **Answer from the link.** A shared card link opens just that card. Tap an answer, type your name once, and you're in the group with your answer counted.
- **The plan.** A third view next to Board and List: one summary per plan (when, where, who's in, who's bringing what, what's still open), ready to send as one message.
- **Your currency, and UPI.** Each group picks a currency. In a rupee group, people can add a UPI ID, and anyone who owes them gets a Pay button with the amount filled in, a QR code and the ID to copy.
- **A board you can make your own.** Cards come in soft paper colours, one per kind, and anyone can recolour a card or stick up to three stickers on it. "Quick looks" dress a card in one tap (Trip, Food, Party, Money, Game, Movie). The palette button changes the whole board: background, pattern, and whether cards are coloured by kind, by plan or left white. The whole group sees the same look.
- **Everything on the card, no hovering.** Each card has a Focus button and a menu (Focus, Edit, Colour and stickers, Send to the chat, Remove). Focus opens the card on its own in the middle of the screen. Photos open full screen, with arrow keys or a swipe to move between them.
- **Automations** (`/log`): nudge only the people who haven't answered, close polls and announce the winner (a tie becomes a wheel), day-before reminders, and a weekly recap.

The demo keeps its data in your browser. Shared groups live on Cloudflare: one Worker (in `worker/`) serves the pages as static files and is the API behind them. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the design, how privacy works without accounts, and the roadmap.

## Run it

```bash
npm install
cp .env.example .env.development.local
cp worker/.dev.vars.example worker/.dev.vars
npm run worker:types
```

Then, in two terminals:

```bash
npm run dev
```

```bash
npm run worker
```

Open http://localhost:3000. To try a group as a second person, open its link on http://b.localhost:3000, which keeps its own storage.

| Script | What it does |
|---|---|
| `npm run dev` | The pages, with live reload, on port 3000 |
| `npm run worker` | The API (groups and planner) on port 8787 |
| `npm run worker:types` | Generate the Worker's types (needed once, and after changing `worker/wrangler.jsonc`) |
| `npm run build` | Build the pages into `out/` as static files |
| `npm run preview` | Build, then serve the whole app from the Worker on port 8787, as it runs online |
| `npm run deploy` | Build and deploy the whole app to Cloudflare |
| `npm test` | Unit tests for the planner, reducer, automations and shared-group rules |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, for the pages and the Worker |

## Deploy

```bash
npx wrangler login
```

```bash
npm run deploy
```

The app is one Worker named `muster`. It needs no settings to run. It is live at https://muster.aditya3dev.workers.dev.

The very first deploy on a Cloudflare account has to be run by a person in a terminal, because Wrangler asks for the account's workers.dev name. Do not deploy through the dashboard's "import a repository" screen: the Wrangler configuration is in `worker/`, not at the top of the repository.

## Claude (optional)

With no key, a built-in rules planner understands the common requests and answers in the browser. With a Claude API key, Claude reads each sentence instead, which handles looser phrasing and several things said at once.

- Locally: add `ANTHROPIC_API_KEY=...` to `worker/.dev.vars`.
- Deployed: `npx wrangler secret put ANTHROPIC_API_KEY --config worker/wrangler.jsonc`

The model is `claude-opus-5-5` unless `PLANNER_MODEL` says otherwise (`claude-haiku-5-5` is faster and cheaper, which suits voice). When a key is set, the sentence, members' first names, and the titles and options of open cards are sent to Anthropic. Nobody's answers are sent.

## Stack

Next.js (App Router) · React · TypeScript · Tailwind CSS · Anthropic SDK · Zod · Vitest · Cloudflare Workers and Durable Objects

## Renaming

The product name lives in one file: `src/lib/brand.ts`.

## Credit

Inspired by [OurSpaces](https://github.com/thomasnguyen/ourspaces-app) (MIT).
