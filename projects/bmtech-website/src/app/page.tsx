import type { Metadata } from "next";
import Link from "next/link";
import "./chooser.css";

export const metadata: Metadata = {
  title: "BMTech website concepts",
  description:
    "Two interactive prototypes of the BMTech website, Blueprint and Control Room. Pick one to explore.",
};

const concepts = [
  {
    name: "Blueprint",
    href: "/blueprint",
    schematic: "rail",
    identity:
      "Editorial, light, paper-and-ink with serif-led type. Reads like an engineering document.",
    traits: [
      ["Navigation", "Left-rail table of contents"],
      ["Centerpiece", "Interactive systems map"],
      ["Tone", "Calm, editorial, precise"],
    ],
  },
  {
    name: "Control Room",
    href: "/control-room",
    schematic: "bar",
    identity:
      "Dark, dense, app-like console with a monospace accent. Reads like operating software.",
    traits: [
      ["Navigation", "Top status bar and command palette"],
      ["Centerpiece", "Agent fleet dashboard and run console"],
      ["Tone", "Technical, live, operational"],
    ],
  },
] as const;

export default function Home() {
  return (
    <div className="ch-root">
      <main className="ch-main">
        <h1 className="ch-title">BMTech website concepts</h1>
        <p className="ch-intro">
          Two interactive prototypes of the same site, each with its own look and way of navigating.
          Open one and explore.
        </p>
        <ul className="ch-cards">
          {concepts.map((c) => (
            <li key={c.name} className="ch-card">
              <h2>{c.name}</h2>
              <p className="ch-identity">{c.identity}</p>
              <div className={`ch-schematic ch-schematic--${c.schematic}`} aria-hidden="true">
                <div className="ch-part-nav" />
                <div className="ch-part-body">
                  <span />
                  <span />
                  <span />
                  <span />
                </div>
              </div>
              <dl className="ch-traits">
                {c.traits.map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
              <Link href={c.href} prefetch={false} className="ch-link">
                Explore {c.name}
              </Link>
            </li>
          ))}
        </ul>
      </main>
      <footer className="ch-footer">
        Prototype. All AI behaviour is simulated; examples are illustrative.
      </footer>
    </div>
  );
}
