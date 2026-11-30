import { DemoBanner } from "@/components/shared/DemoBanner";

export default function ShowcaseLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <DemoBanner scope="all" />
      {children}
    </>
  );
}
