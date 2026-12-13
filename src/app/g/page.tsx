import { Board } from "@/components/board/Board";
import { LiveFallback } from "@/components/board/GroupChrome";
import { WhenReady } from "@/lib/store";

export default function GroupPage() {
  return (
    <WhenReady fallback={<LiveFallback />}>
      <Board />
    </WhenReady>
  );
}
