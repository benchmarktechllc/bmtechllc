import Image from "next/image";
import { profile } from "@/data/vance";

export function About() {
  return (
    <section
      id="about"
      aria-labelledby="about-heading"
      className="grid scroll-mt-8 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,24rem)]"
    >
      <div>
        <h2 id="about-heading" className="font-heading text-4xl">
          About
        </h2>
        <div className="mt-6 flex max-w-prose flex-col gap-4 leading-relaxed">
          {profile.bio.map((para) => (
            <p key={para}>{para}</p>
          ))}
        </div>
      </div>
      <div className="lg:row-span-2">
        {profile.portrait ? (
          <Image
            src={profile.portrait.src}
            alt={profile.portrait.alt}
            width={640}
            height={800}
            sizes="(min-width: 1024px) 384px, 100vw"
            className="h-auto w-full border border-border object-cover"
          />
        ) : null}
      </div>
      <div>
        <h3 className="font-heading text-2xl">Career</h3>
        <ol className="border-border mt-6 flex flex-col gap-6 border-l pl-6">
          {profile.timeline.map((t) => (
            <li key={`${t.year}-${t.title}`}>
              <p className="text-muted text-sm">{t.year}</p>
              <p className="font-medium">{t.title}</p>
              <p className="text-muted mt-1 text-sm">{t.detail}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
