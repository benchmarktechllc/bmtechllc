import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { FaqBlock, useScrollDepth } from "../../../shared-ui";
import { track } from "../../../analytics";
import { pickIndustry, wording } from "../adapters";
import { useTitle } from "../useTitle";
import { DemoLabel, TriageDemo } from "../demos/Demos";
import { Hero } from "../sections/Hero";
import { ExampleBuild, Recommended, RoiCard, TimeSinks } from "../sections/Industry";
import { Built, CtaBand, Days, Experts, Insights } from "../sections/Common";

const faqClasses = { className: "c-faqb", itemClassName: "c-faqb__item", qClassName: "c-faqb__q", aClassName: "c-faqb__a" };

function Faq({ name }: { name?: string }) {
  return (
    <section className="c-section c-section--warm" aria-labelledby="c-faq-h">
      <div className="c-wrap">
        <FaqBlock heading={<span id="c-faq-h">{name ? `Questions ${name} ask` : "Questions people ask first"}</span>} {...faqClasses} />
      </div>
    </section>
  );
}

function DefaultDemo() {
  return (
    <section className="c-section" aria-labelledby="c-dd-h" data-testid="c-default-demo">
      <div className="c-wrap">
        <div className="c-section__head">
          <h2 id="c-dd-h">See one work, right here</h2>
          <p>A made-up example. Nothing you type leaves your browser.</p>
        </div>
        <DemoLabel />
        <TriageDemo />
      </div>
    </section>
  );
}

/** `/` (industry from ?industry=) and `/for/:slug` (dedicated landing page, same sections plus an FAQ). */
export default function Home() {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const fixed = Boolean(slug);
  const industry = pickIndustry(fixed ? slug : params.get("industry"));
  useScrollDepth(!fixed);
  useTitle(industry ? `${industry.name}: AI agents for your workflow | BMTech` : "BMTech: AI agents built around how your business runs");

  // React Router drops the trailing slash on the basename root ("/c?industry=x"); keep the shareable "/c/?industry=x".
  useEffect(() => {
    const { pathname, search, hash } = window.location;
    if (!fixed && !pathname.endsWith("/")) window.history.replaceState(window.history.state, "", `${pathname}/${search}${hash}`);
  }, [fixed, params]);

  const pick = (s: string) => { setParams({ industry: s }); track("industry_select", { industry: s }); };
  const reset = () => navigate({ search: "" });

  return (
    <main id="main" className="c-main">
      <Hero industry={industry} fixed={fixed && !!industry} onPick={pick} onChange={reset} />
      {industry && (
        <div key={industry.slug}>
          <TimeSinks industry={industry} />
          <Recommended industry={industry} />
          <RoiCard industry={industry} />
          <ExampleBuild industry={industry} />
        </div>
      )}
      {!industry && <><Built /><DefaultDemo /></>}
      <Days />
      <Experts />
      {(fixed || !industry) && <Faq name={industry ? wording(industry).faqAsker : undefined} />}
      <Insights industryName={industry ? wording(industry).readingFor : undefined} />
      <CtaBand withLine={!(fixed && !!industry)} />
    </main>
  );
}
