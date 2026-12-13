import type { ReactNode } from "react";
import { DemoShell } from "@/components/board/GroupChrome";

/**
 * The board is the front page: there is no landing page and no sign-in.
 * Visitors land straight on a working group. A browser that has joined a
 * shared group is sent on to it (see /g). Everyone else gets the demo.
 */
export default function BoardLayout({ children }: { children: ReactNode }) {
  return <DemoShell>{children}</DemoShell>;
}
