import type { Metadata } from "next";
import type { ReactNode } from "react";
import { LiveShell } from "@/components/board/GroupChrome";

// A group's link is its key. Keep these pages out of search engines.
export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * A shared group, opened by its private link: /g#<group id>. The id sits after
 * the "#", so it never reaches this server. The page connects to the group's
 * sync service straight from the browser.
 */
export default function LiveLayout({ children }: { children: ReactNode }) {
  return <LiveShell>{children}</LiveShell>;
}
