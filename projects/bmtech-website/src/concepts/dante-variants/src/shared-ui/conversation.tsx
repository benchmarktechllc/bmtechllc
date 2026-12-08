import type { ReactNode } from "react";
import { DATA_NOTE, FIRST_CONVERSATION_LINE } from "../content/conversation";
import { faq } from "../content/faq";
import { security } from "../content/security";
import { Placeholder } from "./Placeholder";
import "./shared.css";

/** The first-conversation line: how long, free, what you keep. Put it right under every primary "book" CTA and above the intake. */
export function FirstConversation({ className }: { className?: string }) {
  return <p className={`bmt-first${className ? " " + className : ""}`} data-testid="first-conversation">{FIRST_CONVERSATION_LINE}</p>;
}

/** Who replies and when (PH-12): both values are labelled placeholders until the owners confirm. */
export function ReplyLine({ className, lead }: { className?: string; lead?: ReactNode }) {
  return (
    <p className={`bmt-reply${className ? " " + className : ""}`} data-testid="reply-line">
      {lead ? <>{lead} </> : null}
      <Placeholder id="PH-12">named person</Placeholder> replies within <Placeholder id="PH-12">reply time</Placeholder>.
    </p>
  );
}

/** Two-line data-handling note (built from the security block wording). */
export function DataNote({ className }: { className?: string }) {
  return <p className={`bmt-data${className ? " " + className : ""}`} data-testid="data-note">{DATA_NOTE}</p>;
}

interface BlockClasses { className?: string; itemClassName?: string; qClassName?: string; aClassName?: string }

/**
 * The shared FAQ: question, then each answer sentence block, always visible. `ids` picks a subset (default all six, in order).
 * testids: faq-block, faq-item-<id>.
 */
export function FaqBlock({ ids, heading, headingTag: H = "h2", ...c }: { ids?: readonly string[]; heading?: ReactNode; headingTag?: "h2" | "h3" } & BlockClasses) {
  const items = ids ? ids.map((id) => faq.find((f) => f.id === id)).filter((f): f is NonNullable<typeof f> => !!f) : faq;
  return (
    <section className={`bmt-faq${c.className ? " " + c.className : ""}`} data-testid="faq-block">
      {heading ? <H className="bmt-faq__h">{heading}</H> : null}
      {items.map((f) => (
        <article key={f.id} className={`bmt-faq__item${c.itemClassName ? " " + c.itemClassName : ""}`} data-testid={`faq-item-${f.id}`}>
          <h3 className={`bmt-faq__q${c.qClassName ? " " + c.qClassName : ""}`}>{f.q}</h3>
          {f.a.map((para, i) => <p key={i} className={`bmt-faq__a${c.aClassName ? " " + c.aClassName : ""}`}>{para}</p>)}
        </article>
      ))}
    </section>
  );
}

/** The shared security block: the six items from content/security.ts, identical on every variant. testids: security-block, security-item-<id>. */
export function SecurityBlock({ heading, headingTag: H = "h2", ...c }: { heading?: ReactNode; headingTag?: "h2" | "h3" } & BlockClasses) {
  return (
    <section className={`bmt-security${c.className ? " " + c.className : ""}`} data-testid="security-block">
      {heading ? <H className="bmt-security__h">{heading}</H> : null}
      {security.map((s) => (
        <article key={s.id} className={`bmt-security__item${c.itemClassName ? " " + c.itemClassName : ""}`} data-testid={`security-item-${s.id}`}>
          <h3 className={`bmt-security__t${c.qClassName ? " " + c.qClassName : ""}`}>{s.title}</h3>
          <p className={`bmt-security__b${c.aClassName ? " " + c.aClassName : ""}`}>{s.body}</p>
        </article>
      ))}
    </section>
  );
}
