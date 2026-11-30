import type { Metadata } from "next";
import { DemoBanner } from "@/components/shared/DemoBanner";
import { ThemeRoot } from "@/components/shared/ThemeRoot";
import { cinderwellFonts } from "@/styles/fonts/cinderwell";
import { getShowcaseCard } from "@/data/showcase";

export const metadata: Metadata = {
  title: getShowcaseCard("cinderwell").brand,
};

export default function Layout({ children }: LayoutProps<"/cinderwell">) {
  return (
    <ThemeRoot
      site="cinderwell"
      fontClassName={cinderwellFonts}
      className="flex min-h-full flex-1 flex-col"
    >
      <DemoBanner scope="cinderwell" />
      {children}
    </ThemeRoot>
  );
}
