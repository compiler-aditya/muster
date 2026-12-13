import type { Metadata } from "next";
import { LiveFallback } from "@/components/board/GroupChrome";
import { LogView } from "@/components/board/LogView";
import { BRAND } from "@/lib/brand";
import { WhenReady } from "@/lib/store";

export const metadata: Metadata = { title: `What ${BRAND.name} did` };

export default function GroupLogPage() {
  return (
    <WhenReady fallback={<LiveFallback />}>
      <LogView />
    </WhenReady>
  );
}
