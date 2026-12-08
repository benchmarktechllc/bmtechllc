import { Placeholder } from "../../shared-ui";
import { plain } from "./ui";
import { useRef } from "react";
import { Link } from "react-router-dom";
import { type Solution } from "../../content";
import { DemoFor } from "./Demos";
import { SimChips } from "./Demos";
import { useDialog } from "./useDialog";

export const NO_DEMO = "build-handover";

export function SolutionCopy({ s }: { s: Solution }) {
  return (
    <div className="b-panel b-nodemo" data-testid="b-sol-copy">
      <p className="b-mono b-muted">The problem</p>
      <p>{s.problem}</p>
      <p className="b-mono b-muted">What we build and hand over</p>
      <p>{s.how}</p>
    </div>
  );
}

/** Try-it drawer: right panel at 1440, bottom sheet at 390. Holds the full demo for the solution. */
export default function Drawer({ solution, onClose }: { solution: Solution; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useDialog(ref, true, onClose, () => closeRef.current);
  return (
    <div className="b-scrim" onClick={onClose}>
      <div ref={ref} className="b-drawer" role="dialog" aria-modal="true" aria-labelledby="b-drawer-title" data-testid="b-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="b-drawer-head">
          <div>
            <h2 id="b-drawer-title" className="b-h3">{solution.name}</h2>
            <p className="b-muted">{solution.summary}</p>
          </div>
          <button ref={closeRef} type="button" className="b-btn b-btn-ghost b-btn-sm" data-testid="b-drawer-close" onClick={onClose}>Close</button>
        </div>
        {solution.slug === NO_DEMO ? <SolutionCopy s={solution} /> : solution.demo ? (
          <>
            <SimChips />
            <div className="b-canvas b-canvas-drawer"><DemoFor demo={solution.demo} /></div>
          </>
        ) : (
          <div className="b-panel b-nodemo">
            <p className="b-mono b-muted">How it works</p>
            <p>{solution.summary}</p>
          </div>
        )}
        <div className="b-drawer-foot">
          <p className="b-mono b-muted">Real build: {plain(solution.proof.label)} <Placeholder id="PH-16" /></p>
          <Link to={`/solutions/${solution.slug}`} className="b-btn b-btn-ghost b-btn-sm" onClick={onClose}>Details</Link>
        </div>
      </div>
    </div>
  );
}
