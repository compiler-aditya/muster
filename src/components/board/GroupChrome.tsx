"use client";

import { ArrowLeft, ArrowRight, RotateCcw, ScrollText, Sparkles, UserPlus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { AvatarStack } from "@/components/ui/Avatar";
import { BRAND } from "@/lib/brand";
import { demoGroup } from "@/lib/seed";
import { GroupProvider, useGroup, WhenReady } from "@/lib/store";

function DemoBanner() {
  const { reset, toast } = useGroup();
  return (
    <div className="bg-ink text-white">
      <div className="mx-auto flex max-w-5xl items-center gap-2 px-4 py-2 text-sm">
        <Sparkles className="h-4 w-4 shrink-0 text-highlight" />
        <p className="min-w-0 flex-1 truncate">
          <b className="sm:hidden">Live demo</b>
          <b className="hidden sm:inline">You&apos;re in a live demo group.</b>
          <span className="hidden text-white/75 md:inline">
            {" "}
            Vote, spin, pin, or ask {BRAND.name} anything. It all stays in this browser.
          </span>
        </p>
        <button
          type="button"
          onClick={() => {
            reset();
            toast("Demo reset.");
          }}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1.5 font-medium hover:bg-white/10"
        >
          <RotateCcw className="h-4 w-4" />
          <span className="hidden sm:inline">Reset</span>
          <span className="sr-only sm:hidden">Reset the demo</span>
        </button>
        <Link href="/" className="hidden shrink-0 rounded-lg px-2 py-1.5 font-medium hover:bg-white/10 sm:block">
          What&apos;s {BRAND.name}?
        </Link>
        <Link
          href="/groups"
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border-[1.5px] border-ink bg-highlight px-2.5 py-1.5 font-semibold text-ink"
        >
          Start your group
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}

function GroupHeader() {
  const { group } = useGroup();
  const pathname = usePathname();
  const onLog = pathname.endsWith("/log");

  return (
    <header className="sticky top-0 z-20 border-b-[1.5px] border-ink bg-paper/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center gap-2 px-3 py-2 sm:px-4">
        <Link
          href={onLog ? "/demo" : "/"}
          aria-label={onLog ? "Back to the board" : "Back"}
          className="rounded-lg p-2 hover:bg-ink/[0.06]"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <Link href="/demo" className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-ink bg-white text-xl shadow-hard-sm">
            {group.emoji}
          </span>
          <span className="min-w-0">
            <span className="block truncate font-display text-lg font-bold leading-tight">{group.name}</span>
            <span className="flex items-center gap-1.5 text-xs text-muted">
              {group.members.length} members
              {group.demo && <span className="stamp !border-ink/40 !px-1 !py-px !text-[9px] text-muted">Demo</span>}
            </span>
          </span>
        </Link>
        <span className="ml-auto hidden sm:block">
          <AvatarStack members={group.members} size="md" max={5} />
        </span>
        <Link
          href="/groups"
          aria-label="Invite: start your own group first"
          className="btn btn-ghost ml-auto sm:ml-1"
        >
          <UserPlus className="h-4 w-4" />
          <span className="hidden sm:inline">Invite</span>
        </Link>
        <Link
          href={onLog ? "/demo" : "/demo/log"}
          aria-label={`What ${BRAND.name} did`}
          aria-current={onLog ? "page" : undefined}
          className={`rounded-xl border-[1.5px] p-2 ${onLog ? "border-ink bg-highlight shadow-hard-sm" : "border-transparent hover:bg-ink/[0.06]"}`}
        >
          <ScrollText className="h-5 w-5" />
        </Link>
      </div>
    </header>
  );
}

export function BoardSkeleton() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6" aria-busy="true" aria-label="Loading the board">
      <div className="grid gap-4 md:grid-cols-2">
        {[52, 40, 44, 36].map((h, i) => (
          <div key={i} className="paper-card overflow-hidden opacity-60" style={{ height: `${h * 4}px` }}>
            <div className="shimmer h-full w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Everything around the demo: the stored group, the banner and the header. */
export function DemoShell({ children }: { children: ReactNode }) {
  return (
    <GroupProvider seed={demoGroup} storageKey="muster:demo:v1">
      <WhenReady fallback={<div className="h-[6.25rem] border-b-[1.5px] border-ink bg-ink/5" />}>
        <DemoBanner />
        <GroupHeader />
      </WhenReady>
      {children}
    </GroupProvider>
  );
}
