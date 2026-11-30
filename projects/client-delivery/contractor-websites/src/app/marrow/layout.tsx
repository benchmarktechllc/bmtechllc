import type { Metadata } from "next";
import { DemoBanner } from "@/components/shared/DemoBanner";
import { SkipLink } from "@/components/shared/SkipLink";
import { ThemeRoot } from "@/components/shared/ThemeRoot";
import { marrowFonts } from "@/styles/fonts/marrow";
import { getShowcaseCard } from "@/data/showcase";
import { SiteFooter } from "./_components/SiteFooter";
import { SiteHeader } from "./_components/SiteHeader";
import "./_components/marrow.css";

export const metadata: Metadata = { title: getShowcaseCard("marrow").brand };

export default function Layout({ children }: LayoutProps<"/marrow">) {
  return (
    <ThemeRoot
      site="marrow"
      fontClassName={marrowFonts}
      className="flex min-h-full flex-1 flex-col"
    >
      <SkipLink />
      <DemoBanner scope="marrow" />
      <SiteHeader />
      {children}
      <SiteFooter />
    </ThemeRoot>
  );
}
