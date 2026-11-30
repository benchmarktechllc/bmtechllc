import type { Metadata } from "next";
import { DemoBanner } from "@/components/shared/DemoBanner";
import { ThemeRoot } from "@/components/shared/ThemeRoot";
import { vanceFonts } from "@/styles/fonts/vance";
import { getShowcaseCard } from "@/data/showcase";

export const metadata: Metadata = { title: getShowcaseCard("vance").brand };

export default function Layout({ children }: LayoutProps<"/vance">) {
  return (
    <ThemeRoot
      site="vance"
      fontClassName={vanceFonts}
      className="flex min-h-full flex-1 flex-col"
    >
      <DemoBanner scope="vance" />
      {children}
    </ThemeRoot>
  );
}
