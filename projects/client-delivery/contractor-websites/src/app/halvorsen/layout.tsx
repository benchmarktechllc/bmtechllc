import type { Metadata } from "next";
import { DemoBanner } from "@/components/shared/DemoBanner";
import { ThemeRoot } from "@/components/shared/ThemeRoot";
import { halvorsenFonts } from "@/styles/fonts/halvorsen";
import { getShowcaseCard } from "@/data/showcase";

export const metadata: Metadata = { title: getShowcaseCard("halvorsen").brand };

export default function Layout({ children }: LayoutProps<"/halvorsen">) {
  return (
    <ThemeRoot
      site="halvorsen"
      fontClassName={halvorsenFonts}
      className="flex min-h-full flex-1 flex-col"
    >
      <DemoBanner scope="halvorsen" />
      {children}
    </ThemeRoot>
  );
}
