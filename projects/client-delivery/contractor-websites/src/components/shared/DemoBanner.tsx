import Link from "next/link";
import type { SiteId } from "@/lib/types";
import { ResetDemoButton } from "./ResetDemoButton";

export function DemoBanner({ scope }: { scope: SiteId | "all" }) {
  return (
    <section
      aria-label="Demo banner"
      className="border-border bg-surface text-fg flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b px-4 py-2 text-sm"
    >
      <p>
        Fictional company · BMTech demo ·{" "}
        <Link href="/" className="text-fg underline underline-offset-2">
          Back to showcase
        </Link>
      </p>
      <ResetDemoButton scope={scope} />
    </section>
  );
}
