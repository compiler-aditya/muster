import { Board } from "@/components/board/Board";
import { BoardSkeleton } from "@/components/board/GroupChrome";
import { WhenReady } from "@/lib/store";

export default function HomePage() {
  return (
    <WhenReady fallback={<BoardSkeleton />}>
      <Board />
    </WhenReady>
  );
}
