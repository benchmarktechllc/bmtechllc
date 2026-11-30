import type { Metadata } from "next";
import { formOptions, taxonomy } from "@/data/halvorsen";
import { SubcontractorForm } from "../_components/SubcontractorForm";

export const metadata: Metadata = {
  title: "Subcontractor registration, Halvorsen Pierce Construction",
};

export default function Page() {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 focus-visible:outline-none sm:px-6"
    >
      <h1 className="font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
        Subcontractor registration
      </h1>
      <p className="text-muted mt-3 mb-8 max-w-prose">
        Register your firm for upcoming bid lists. We review trade, licensing,
        insurance and capacity before we invite a bid.
      </p>
      <SubcontractorForm taxonomy={taxonomy} options={formOptions} />
    </main>
  );
}
