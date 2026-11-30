import type { Metadata } from "next";
import { formOptions, taxonomy } from "@/data/halvorsen";
import { RfpForm } from "../_components/RfpForm";

export const metadata: Metadata = {
  title: "Request for proposal, Halvorsen Pierce Construction",
};

export default function Page() {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 focus-visible:outline-none sm:px-6"
    >
      <h1 className="font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
        Request for proposal
      </h1>
      <p className="text-muted mt-3 mb-8 max-w-prose">
        Tell us about the project and we will reply with a delivery approach.
        Attach drawings if you have them; only the file names are kept.
      </p>
      <RfpForm taxonomy={taxonomy} options={formOptions} />
    </main>
  );
}
