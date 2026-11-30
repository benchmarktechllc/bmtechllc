import type { Metadata } from "next";
import {
  CostEstimator,
  EstimateHandoffLink,
} from "@/components/shared/CostEstimator";
import { estimateRates } from "@/data/marrow";

export const metadata: Metadata = {
  title: "Renovation cost estimate, Atelier Marrow Renovation",
};

export default function Page() {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto w-full max-w-6xl flex-1 px-4 py-12 focus-visible:outline-none sm:px-6 sm:py-16 lg:px-8"
    >
      <h1 className="font-heading text-4xl leading-tight font-bold tracking-tight sm:text-5xl">
        Estimate your renovation
      </h1>
      <p className="text-muted mt-4 mb-10 max-w-prose text-lg">
        Choose the room, its size and a finish tier. The range updates as you
        change anything.
      </p>
      <CostEstimator rates={estimateRates}>
        <EstimateHandoffLink href="/marrow/consult">
          Book a consultation with this estimate
        </EstimateHandoffLink>
      </CostEstimator>
    </main>
  );
}
