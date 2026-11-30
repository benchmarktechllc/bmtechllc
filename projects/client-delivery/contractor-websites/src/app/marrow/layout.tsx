import type { Metadata } from "next";
import { DemoBanner } from "@/components/shared/DemoBanner";
import { ThemeRoot } from "@/components/shared/ThemeRoot";
import { marrowFonts } from "@/styles/fonts/marrow";
import { getShowcaseCard } from "@/data/showcase";

export const metadata: Metadata = { title: getShowcaseCard("marrow").brand };

export default function Layout({ children }: LayoutProps<"/marrow">) {
  return (
    <ThemeRoot
      site="marrow"
      fontClassName={marrowFonts}
      className="flex min-h-full flex-1 flex-col"
    >
      <DemoBanner scope="marrow" />
      {children}
    </ThemeRoot>
  );
}
