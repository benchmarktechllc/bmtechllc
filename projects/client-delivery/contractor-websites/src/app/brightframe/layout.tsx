import type { Metadata } from "next";
import { DemoBanner } from "@/components/shared/DemoBanner";
import { ThemeRoot } from "@/components/shared/ThemeRoot";
import { brightframeFonts } from "@/styles/fonts/brightframe";
import { getShowcaseCard } from "@/data/showcase";

export const metadata: Metadata = {
  title: getShowcaseCard("brightframe").brand,
};

export default function Layout({ children }: LayoutProps<"/brightframe">) {
  return (
    <ThemeRoot
      site="brightframe"
      fontClassName={brightframeFonts}
      className="flex min-h-full flex-1 flex-col"
    >
      <DemoBanner scope="brightframe" />
      {children}
    </ThemeRoot>
  );
}
