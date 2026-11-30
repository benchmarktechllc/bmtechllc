import type { Metadata } from "next";
import { Suspense } from "react";
import { BookingCalendar } from "@/components/shared/BookingCalendar";
import {
  AttachedEstimate,
  EstimateRegion,
} from "../_components/ConsultEstimate";
import { ConsultInquiryForm } from "../_components/ConsultInquiryForm";

export const metadata: Metadata = {
  title: "Book a consultation, Atelier Marrow Renovation",
};

export default function Page() {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-12 px-4 py-12 focus-visible:outline-none sm:px-6 sm:py-16 lg:px-8"
    >
      <div>
        <h1 className="font-heading text-4xl leading-tight font-bold tracking-tight sm:text-5xl">
          Book a consultation
        </h1>
        <p className="text-muted mt-4 max-w-prose text-lg">
          Pick a time, then tell us about the room. If you came from the
          estimator, your estimate travels with the inquiry.
        </p>
      </div>
      <Suspense fallback={<EstimateRegion />}>
        <AttachedEstimate />
      </Suspense>
      <BookingCalendar site="marrow" />
      <Suspense fallback={null}>
        <ConsultInquiryForm />
      </Suspense>
    </main>
  );
}
