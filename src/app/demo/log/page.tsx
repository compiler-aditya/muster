import type { Metadata } from "next";
import { BoardSkeleton } from "@/components/board/GroupChrome";
import { LogView } from "@/components/board/LogView";
import { BRAND } from "@/lib/brand";
import { WhenReady } from "@/lib/store";

export const metadata: Metadata = { title: `What ${BRAND.name} did` };

export default function LogPage() {
  return (
    <WhenReady fallback={<BoardSkeleton />}>
      <LogView />
    </WhenReady>
  );
}
