import { Placeholder } from "./Placeholder";
import "./shared.css";

export type BuildShotKind = "project-1" | "project-2";
const LABELS: Record<BuildShotKind, string> = {
  "project-1": "Project to be added",
  "project-2": "Project to be added",
};

/**
 * Labelled slot for a real build screenshot (PH-15). Until a screenshot is supplied it shows a clearly labelled placeholder
 * that says the picture will use fictional data. Swap the inner box for an <img> when the file exists.
 */
export function BuildShot({ kind, className, caption }: { kind: BuildShotKind; className?: string; caption?: string }) {
  const name = LABELS[kind];
  return (
    <figure className={`bmt-shot${className ? " " + className : ""}`} data-testid={`build-shot-${kind}`}>
      <div className="bmt-shot__box" role="img" aria-label={`${name} screenshot, fictional data, to be supplied`}>
        <span className="bmt-shot__name">{name}</span>
        <span className="bmt-shot__note">Screenshot with fictional data <Placeholder id="PH-15" /></span>
      </div>
      <figcaption className="bmt-shot__cap">{caption ?? `${name}. Screenshot to come, shown with fictional data.`}</figcaption>
    </figure>
  );
}
