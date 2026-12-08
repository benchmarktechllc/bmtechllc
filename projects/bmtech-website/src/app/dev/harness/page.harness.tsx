import type { Metadata } from "next";
import { FlowHarness } from "./_harness/FlowHarness";

export const metadata: Metadata = {
  title: "Core flow harness (dev only)",
  robots: { index: false, follow: false },
};

export default function HarnessPage() {
  return <FlowHarness />;
}
