import type { Metadata } from "next";
import { DemoBanner } from "@/components/shared/DemoBanner";
import { SkipLink } from "@/components/shared/SkipLink";
import { ThemeRoot } from "@/components/shared/ThemeRoot";
import { vanceFonts } from "@/styles/fonts/vance";
import { getShowcaseCard } from "@/data/showcase";
import { SiteFooter } from "./_components/SiteFooter";
import { SiteHeader } from "./_components/SiteHeader";
import "./_components/vance.css";

export const metadata: Metadata = { title: getShowcaseCard("vance").brand };

export default function Layout({ children }: LayoutProps<"/vance">) {
  return (
    <ThemeRoot
      site="vance"
      fontClassName={vanceFonts}
      className="flex min-h-full flex-1 flex-col"
    >
      <SkipLink />
      <DemoBanner scope="vance" />
      <SiteHeader />
      {children}
      <SiteFooter />
    </ThemeRoot>
  );
}
