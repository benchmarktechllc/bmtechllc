import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { approach } from "../../content";
import { Placeholder, FaqBlock, SecurityBlock } from "../../shared-ui";
import { CtaBand, Page, Section } from "./ui";

export default function Approach() {
  const { hash } = useLocation();
  useEffect(() => {
    const id = hash.slice(1);
    if (!id) return;
    const kind = id.startsWith("faq-") ? "faq-item-" : id.startsWith("security-") ? "security-item-" : "";
    requestAnimationFrame(() => (kind ? document.querySelector(`[data-testid="${kind}${id.slice(kind === "faq-item-" ? 4 : 9)}"]`) : document.getElementById(id))?.scrollIntoView({ block: "center" }));
  }, [hash]);
  return (
    <Page title="Approach" index="approach / how we ship" h1="Five stages, three checks" lede="A change moves forward only when its check passes. You agree one number before anything is built, and you own the system.">
      <section className="b-wrap b-grid-sec" aria-label="Stages">
        <ol className="b-pipe">
          {approach.map((s) => (
            <li key={s.id} id={`approach-${s.id}`} className="b-node">
              <span className="b-node-dot" aria-hidden="true" />
              <p className="b-node-id">Step {s.n}</p>
              <h2 className="b-h5">{s.title}</h2>
              <p className="b-muted b-node-sum">{s.summary} {s.placeholders?.map((p) => <Placeholder key={p} id={p} />)}</p>
            </li>
          ))}
        </ol>
      </section>
      <Section id="b-security" title="Ownership and your data">
        <SecurityBlock className="b-facts b-facts-2" itemClassName="b-panel b-fact" qClassName="b-h5" aClassName="b-muted" />
      </Section>
      <Section id="b-faq" title="Questions we get asked">
        <FaqBlock className="b-faq" />
      </Section>
      <CtaBand />
    </Page>
  );
}
