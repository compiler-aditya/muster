"use client";

import type { ReactNode } from "react";
import { CardView } from "@/components/cards/CardView";
import { demoGroup } from "@/lib/seed";
import { GroupProvider, useGroup, WhenReady } from "@/lib/store";

/** An in-memory copy of the demo group, so the landing page's cards are live. */
export function PreviewProvider({ children }: { children: ReactNode }) {
  return <GroupProvider seed={demoGroup}>{children}</GroupProvider>;
}

function Live({ id }: { id: string }) {
  const { group } = useGroup();
  const card = group.cards.find((c) => c.id === id);
  return card ? <CardView card={card} bare /> : null;
}

/** One real, working card from the demo group. */
export function PreviewCard({ id, minHeight = 220 }: { id: string; minHeight?: number }) {
  return (
    <WhenReady fallback={<div className="paper-card opacity-50" style={{ minHeight }} />}>
      <Live id={id} />
    </WhenReady>
  );
}
