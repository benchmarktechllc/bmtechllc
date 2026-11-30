import { getShowcaseCard } from "@/data/showcase";

export default function Page() {
  const { brand, styleName } = getShowcaseCard("brightframe");
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6 sm:py-20">
      <h1 className="font-heading text-4xl leading-tight text-balance sm:text-6xl">
        {brand}
      </h1>
      <p className="text-muted mt-4 text-lg">{styleName}</p>
    </main>
  );
}
