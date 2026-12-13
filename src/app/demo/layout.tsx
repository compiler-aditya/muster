import { DemoShell } from "@/components/board/GroupChrome";

export default function DemoLayout({ children }: LayoutProps<"/demo">) {
  return <DemoShell>{children}</DemoShell>;
}
