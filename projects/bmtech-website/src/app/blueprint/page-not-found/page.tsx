import type { Metadata } from "next";
import { BlueprintNotFound } from "../../../concepts/blueprint/not-found/BlueprintNotFound";

// Built as a normal page, then copied to out/blueprint/404.html by scripts/concept-404.mjs.
export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <BlueprintNotFound />;
}
