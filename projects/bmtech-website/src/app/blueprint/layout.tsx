import type { Metadata } from "next";
import type { ReactNode } from "react";
import { blueprintFontClasses } from "../../concepts/blueprint/fonts";
import { BlueprintShell } from "../../concepts/blueprint/shell/BlueprintShell";

export const metadata: Metadata = {
  title: { template: "%s · Blueprint", default: "Blueprint" },
};

export default function BlueprintLayout({ children }: { children: ReactNode }) {
  return (
    <div
      data-concept="blueprint"
      className={`${blueprintFontClasses} min-h-dvh bg-bp-paper font-bp-sans text-bp-ink`}
    >
      <BlueprintShell>{children}</BlueprintShell>
    </div>
  );
}
