import type { Metadata } from "next";
import { BookingCalendar } from "@/components/shared/BookingCalendar";

export const metadata: Metadata = { title: "Book a consultation" };

export default function Page() {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-12 focus-visible:outline-none sm:px-6 sm:py-20 lg:px-8"
      data-vance-page="book"
    >
      <h1 className="font-heading text-5xl leading-none sm:text-6xl">
        Book a consultation
      </h1>
      <p className="mt-6 max-w-prose text-lg leading-relaxed">
        A first conversation is about an hour, on site or by video. Choose a
        time below and I will confirm it.
      </p>
      <div className="mt-10">
        <BookingCalendar site="vance" />
      </div>
    </main>
  );
}
