import { FictionalNotice } from "@/components/shared/FictionalNotice";
import { showcaseCards } from "@/data/showcase";
import { ShowcaseCard } from "./_components/ShowcaseCard";

export default function ShowcasePage() {
  return (
    <>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-16">
        <h1 className="font-heading max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
          Contractor website demos · BMTech
        </h1>
        <ol
          aria-label="Demo sites"
          className="mt-10 grid grid-cols-1 gap-6 sm:mt-14 md:grid-cols-2 xl:grid-cols-3"
        >
          {showcaseCards.map((card) => (
            <li key={card.site} className="min-w-0">
              <ShowcaseCard card={card} />
            </li>
          ))}
        </ol>
      </main>
      <footer className="border-border border-t px-4 py-6 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <FictionalNotice />
        </div>
      </footer>
    </>
  );
}
