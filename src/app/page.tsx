import {
  ArrowRight,
  BellRing,
  Check,
  Eye,
  Mail,
  Newspaper,
  Play,
  Sparkles,
  Trophy,
  UserCheck,
  Zap,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { HeroPhone } from "@/components/landing/HeroPhone";
import { PreviewCard, PreviewProvider } from "@/components/landing/Preview";
import { Logo, LogoMark } from "@/components/ui/Logo";
import { BRAND } from "@/lib/brand";
import { KINDS } from "@/lib/kinds";

const B = BRAND.name;

function DemoButton({ large = false }: { large?: boolean }) {
  return (
    <Link href="/demo" className={`btn btn-primary ${large ? "btn-lg" : ""}`}>
      <Play className="h-4 w-4" fill="currentColor" />
      {large ? "Try the live demo" : "Live demo"}
    </Link>
  );
}

function StartButton() {
  return (
    <Link href="/groups" className="btn btn-ghost btn-lg">
      Start your group
      <ArrowRight className="h-4 w-4" />
    </Link>
  );
}

const STATS = [
  ["13", "kinds of cards"],
  ["4", "automations working for you"],
  ["1", "sentence to plan a whole night"],
  ["0", "group chat admins needed"],
];

const CHAT: [string, string, "l" | "r"][] = [
  ["Sam", "who's in for sat??", "l"],
  ["Priya", "me! where tho", "r"],
  ["Jordan", "thai? pizza?", "l"],
  ["Sam", "can someone make a poll", "l"],
  ["Leo", "what time", "r"],
  ["Priya", "bump", "l"],
  ["Sam", "??", "l"],
];

const WEEK: { day: string; who: "You" | typeof B; title: string; text: string; icon: LucideIcon }[] = [
  {
    day: "Mon",
    who: "You",
    title: "One sentence",
    text: "“Plan dinner Saturday at 7, Thai or pizza.” Four cards land on everyone's phone.",
    icon: Sparkles,
  },
  {
    day: "Tue",
    who: B,
    title: "The nudge",
    text: `Two people haven't voted. ${B} emails just them, not the whole group.`,
    icon: BellRing,
  },
  {
    day: "Thu",
    who: B,
    title: "The result",
    text: "The poll closes on time and everyone hears “Thai wins, 4 to 2”. A tie becomes a wheel.",
    icon: Trophy,
  },
  {
    day: "Fri",
    who: B,
    title: "The reminder",
    text: "“Tomorrow at 7. You're bringing drinks.” Plus whatever is still unclaimed.",
    icon: Mail,
  },
  {
    day: "Sun",
    who: B,
    title: "The recap",
    text: "Five lines on what got decided, what's next, and who still owes an answer.",
    icon: Newspaper,
  },
];

const SHOWCASE = [
  "c-wheel",
  "c-photos",
  "c-when",
  "c-note",
  "c-split",
  "c-checkin",
  "c-todos",
  "c-question",
  "c-itinerary",
  "c-bring",
  "c-countdown",
  "c-rsvp",
];

const TRUST: [LucideIcon, string, string][] = [
  [Eye, "You see it first", "Every AI draft opens as an editable preview. Nothing posts until you tap Post."],
  [
    UserCheck,
    "It never invents people",
    "Names on a wheel come from your real members or your Yes list, filled in by code, not the model.",
  ],
  [
    Zap,
    "It doesn't nag everyone",
    "Nudges go only to the people who haven't answered, at most once a day per card.",
  ],
];

export default function Home() {
  return (
    <PreviewProvider>
      <header className="sticky top-0 z-30 border-b-[1.5px] border-ink/10 bg-paper/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-2.5 sm:px-6">
          <Link href="/" aria-label={`${B} home`}>
            <Logo />
          </Link>
          <nav className="mx-auto hidden gap-7 text-sm font-medium md:flex">
            <a href="#week" className="hover:underline">
              How it works
            </a>
            <a href="#cards" className="hover:underline">
              Cards
            </a>
            <a href="#trust" className="hover:underline">
              Why trust it
            </a>
          </nav>
          <Link href="/groups" className="ml-auto text-sm font-semibold hover:underline md:ml-0">
            Sign in
          </Link>
          <DemoButton />
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="dot-grid">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-12 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:pb-24 lg:pt-20">
            <div>
              <span className="stamp -rotate-2 bg-highlight">For friend groups, families, teams, and trips</span>
              <h1 className="mt-4 font-display text-[2.9rem] font-extrabold leading-[0.98] tracking-tight sm:text-7xl lg:text-[5rem]">
                The group chat admin you <span className="hl">never have to be.</span>
              </h1>
              <p className="mt-5 max-w-xl text-lg text-muted">
                Say what your group needs. {B} makes the poll, the guest list, and the bring list, then chases whoever
                hasn&apos;t answered and posts the result.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <DemoButton large />
                <StartButton />
              </div>
              <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                {["Demo needs no sign-up", "Works on any phone", "Nothing to install"].map((item) => (
                  <li key={item} className="inline-flex items-center gap-1">
                    <Check className="h-3.5 w-3.5 text-done" strokeWidth={3} />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <HeroPhone />
          </div>
        </section>

        {/* Numbers */}
        <section className="bg-ink text-white">
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-8 px-4 py-9 sm:px-6 md:grid-cols-4">
            {STATS.map(([n, label]) => (
              <div key={label}>
                <p className="font-display text-5xl font-extrabold leading-none text-highlight">{n}</p>
                <p className="mt-2 text-sm text-white/75">{label}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Chat vs. card */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
          <h2 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
            Same plan. A lot less chasing.
          </h2>
          <div className="mt-8 grid items-start gap-8 lg:grid-cols-2">
            <div className="-rotate-1 rounded-2xl border-[1.5px] border-ink bg-sand p-4 shadow-hard sm:p-5">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl font-bold">The group chat</h3>
                <span className="rounded-full border-[1.5px] border-ink bg-white px-2 py-0.5 text-[11px] font-bold">
                  47 unread
                </span>
              </div>
              <ul className="mt-3 space-y-2">
                {CHAT.map(([name, text, side], i) => (
                  <li key={i} className={`flex ${side === "r" ? "justify-end" : ""}`}>
                    <span className="rounded-2xl border-[1.5px] border-ink bg-white px-3 py-1.5 text-sm">
                      <b>{name}</b> {text}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-sm text-muted">Three days later, nobody knows where dinner is.</p>
            </div>

            <div className="relative">
              <span className="stamp absolute -top-2.5 left-4 z-10 bg-highlight shadow-[1px_1px_0_#1d1b18]">In {B}</span>
              <PreviewCard id="c-poll" minHeight={250} />
              <div className="paper-card mt-4 flex items-start gap-3 p-3.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-ink bg-cobalt text-white">
                  <BellRing className="h-4 w-4" />
                </span>
                <p className="text-sm text-muted">
                  <b className="text-ink">{B} nudged Mei and Leo,</b> the only two who hadn&apos;t voted. Nobody else
                  got pinged.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* The week */}
        <section id="week" className="scroll-mt-16 border-y-[1.5px] border-ink bg-white">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
            <span className="stamp bg-highlight">Automation</span>
            <h2 className="mt-3 max-w-2xl font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
              You do Monday. {B} does the rest of the week.
            </h2>
            <ol className="relative mt-10 grid gap-6 md:grid-cols-5 md:gap-4">
              <span className="dotted-rule absolute left-0 right-0 top-5 hidden opacity-40 md:block" />
              {WEEK.map((step) => {
                const you = step.who === "You";
                return (
                  <li key={step.day} className="relative flex gap-4 md:block">
                    <span
                      className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-ink shadow-hard-sm ${
                        you ? "bg-highlight" : "bg-cobalt text-white"
                      }`}
                    >
                      <step.icon className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 md:mt-3 md:flex-col md:items-start md:gap-0.5">
                        <span className="font-display text-xl font-bold leading-none">{step.day}</span>
                        <span
                          className={`rounded px-1 py-0.5 text-[9px] font-bold uppercase leading-none tracking-wider text-white ${
                            you ? "bg-ink" : "bg-cobalt"
                          }`}
                        >
                          {step.who}
                        </span>
                      </p>
                      <div className="paper-card mt-2 p-3">
                        <p className="font-display font-bold leading-tight">{step.title}</p>
                        <p className="mt-1 text-[13px] leading-snug text-muted">{step.text}</p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
            <div className="mt-9 flex flex-wrap items-center gap-x-4 gap-y-2">
              <DemoButton large />
              <p className="text-sm text-muted">In the demo, open the log and press “Chase now”.</p>
            </div>
          </div>
        </section>

        {/* The cards */}
        <section id="cards" className="scroll-mt-16 overflow-hidden py-16 lg:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 className="max-w-xl font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
                Thirteen kinds of cards. {B} picks the right ones.
              </h2>
              <p className="max-w-xs text-muted">
                Describe the plan in plain words. {B} drafts the cards, you check them, everyone sees them.
              </p>
            </div>
            <ul className="mt-6 flex flex-wrap gap-2">
              {KINDS.map((k) => (
                <li
                  key={k.kind}
                  className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-ink bg-white px-3 py-1 text-sm font-medium shadow-[1px_1px_0_#1d1b18]"
                >
                  <k.icon className="h-4 w-4 text-cobalt" />
                  {k.name}
                </li>
              ))}
            </ul>
            <p className="mt-6 text-xs font-bold uppercase tracking-widest text-muted">
              These are live. Tap around, then swipe for more →
            </p>
          </div>
          <div
            className="no-scrollbar mt-3 flex snap-x snap-mandatory items-start gap-4 overflow-x-auto pb-6 pt-3"
            style={{
              paddingInline: "max(1rem, calc((100vw - 72rem) / 2 + 1.5rem))",
              scrollPaddingInline: "max(1rem, calc((100vw - 72rem) / 2 + 1.5rem))",
            }}
          >
            {SHOWCASE.map((id, i) => (
              <div
                key={id}
                className="w-[86vw] max-w-[340px] shrink-0 snap-center sm:snap-start"
                style={{ transform: `rotate(${i % 2 ? 0.6 : -0.6}deg)` }}
              >
                <PreviewCard id={id} />
              </div>
            ))}
          </div>
        </section>

        {/* Trust */}
        <section id="trust" className="scroll-mt-16 bg-cobalt text-white">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
            <h2 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
              An AI that knows its place.
            </h2>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {TRUST.map(([Icon, title, text]) => (
                <div key={title} className="rounded-2xl border-[1.5px] border-white/30 bg-white/10 p-5">
                  <Icon className="h-6 w-6 text-highlight" />
                  <h3 className="mt-3 font-display text-xl font-bold">{title}</h3>
                  <p className="mt-1.5 text-sm text-white/85">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Closing */}
        <section className="dot-grid">
          <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
            <LogoMark className="mx-auto h-12 w-12" />
            <h2 className="mt-4 font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
              Your group is one sentence away from a plan.
            </h2>
            <p className="mx-auto mt-3 max-w-sm text-muted">
              Jump into a live demo group right now. No account, nothing to install.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <DemoButton large />
              <StartButton />
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t-[1.5px] border-ink/15">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-muted sm:px-6">
          <Logo className="text-ink" />
          <p>
            Inspired by{" "}
            <a
              href="https://github.com/thomasnguyen/ourspaces-app"
              className="underline underline-offset-2"
              target="_blank"
              rel="noreferrer"
            >
              OurSpaces
            </a>{" "}
            (MIT).
          </p>
        </div>
      </footer>
    </PreviewProvider>
  );
}
