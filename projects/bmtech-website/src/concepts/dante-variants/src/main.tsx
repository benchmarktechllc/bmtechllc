import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { baseUrl, variantFromPath, type Variant } from "./variant-path";
import { resolveVariant } from "./analytics/variant";
import { loadFonts } from "./shared-ui/fonts";
import { AbDashboard, abEnabled } from "./shared-ui";
import Showcase from "./showcase/Showcase";
import VariantA from "./variants/a/App";
import VariantB from "./variants/b/App";
import VariantC from "./variants/c/App";

const APPS: Record<Variant, () => React.JSX.Element> = { a: VariantA, b: VariantB, c: VariantC };

// 0. /__ab (root path, outside the variant paths): the local A/B counter, no variant assignment.
const restPath = window.location.pathname.slice(baseUrl().length - 1);
const isAb = abEnabled() && /^\/__ab\/?$/.test(restPath);

// 00. Showcase page: <base>showcase/ in every build; also the root of the Pages build (VITE_SHOWCASE_ROOT=1). No variant is assigned.
const isShowcase = /^\/showcase\/?$/.test(restPath) || (import.meta.env.VITE_SHOWCASE_ROOT === "1" && /^\/?$/.test(restPath));
if (isShowcase) {
  document.documentElement.dataset.variant = "showcase";
  createRoot(document.getElementById("root")!).render(<StrictMode><Showcase /></StrictMode>);
} else {

// 1. An explicit ?v=a|b|c|reset always wins (review round 2): it overrides the path variant and the sticky choice.
//    Otherwise the path wins (/a/, /b/, /c/); otherwise resolve (sticky, then hash of the visitor id).
const pathVariant = variantFromPath(window.location.pathname);
const q = new URLSearchParams(window.location.search).get("v");
const explicit = (q === "a" || q === "b" || q === "c" || q === "reset") && q !== pathVariant; // ?v equal to the path variant just keeps the path
let variant = (pathVariant ?? undefined) as Variant | undefined;
const resolved = isAb ? (pathVariant ?? "a") : resolveVariant(explicit ? null : pathVariant);
if (!isAb && (!pathVariant || explicit)) {
  variant = resolved;
  const url = new URL(window.location.href);
  url.searchParams.delete("v");
  const qs = url.searchParams.toString();
  window.history.replaceState(null, "", `${baseUrl()}${variant}/${qs ? `?${qs}` : ""}${url.hash}`);
} else if (!isAb && q === pathVariant) {
  const url = new URL(window.location.href);
  url.searchParams.delete("v");
  window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
}
document.documentElement.dataset.variant = variant ?? resolved;
void loadFonts((variant ?? resolved) as Variant); // self-hosted @fontsource, no CDN
const App = APPS[(variant ?? resolved) as Variant];

createRoot(document.getElementById("root")!).render(
  isAb ? (
    <StrictMode>
      <AbDashboard />
    </StrictMode>
  ) : (
  <StrictMode>
    <BrowserRouter basename={`${baseUrl()}${variant ?? resolved}`}>
      <App />
    </BrowserRouter>
  </StrictMode>
  ),
);
}
