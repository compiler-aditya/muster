import { ArrowLeft, Play } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: "Start your group" };

const NEXT = [
  "Sign in with Google or email",
  "Create a group and invite people with a link",
  "Cards that update live on everyone's phone",
  "Real nudges, results, reminders and recaps by email",
];

/** Real groups need accounts and a database, which are the next build step. */
export default function GroupsPage() {
  return (
    <main className="dot-grid flex flex-1 flex-col items-center px-4 py-10">
      <Link href="/" aria-label={`${BRAND.name} home`}>
        <Logo />
      </Link>
      <div className="paper-card mt-8 w-full max-w-md p-6">
        <span className="stamp bg-highlight">Coming next</span>
        <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight">Your own group is almost here.</h1>
        <p className="mt-2 text-muted">
          Right now {BRAND.name} runs as a live demo in your browser. Groups you can share are being built next:
        </p>
        <ul className="mt-4 space-y-2 text-sm">
          {NEXT.map((item) => (
            <li key={item} className="flex items-start gap-2">
              <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full border-[1.5px] border-ink bg-cobalt" />
              {item}
            </li>
          ))}
        </ul>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/demo" className="btn btn-primary btn-lg">
            <Play className="h-4 w-4" fill="currentColor" />
            Try the live demo
          </Link>
          <Link href="/" className="btn btn-ghost btn-lg">
            <ArrowLeft className="h-4 w-4" />
            Back
          </Link>
        </div>
      </div>
    </main>
  );
}
