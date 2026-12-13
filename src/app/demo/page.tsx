import type { Metadata } from "next";
import { Board } from "@/components/board/Board";
import { BoardSkeleton } from "@/components/board/GroupChrome";
import { WhenReady } from "@/lib/store";

export const metadata: Metadata = { title: "Live demo" };

export default function DemoPage() {
  return (
    <WhenReady fallback={<BoardSkeleton />}>
      <Board />
    </WhenReady>
  );
}
