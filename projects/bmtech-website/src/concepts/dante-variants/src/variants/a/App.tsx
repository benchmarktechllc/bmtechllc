import { Navigate, Route, Routes } from "react-router-dom";
import { AbDashboard, abEnabled } from "../../shared-ui/AbDashboard";
import Shell from "./Shell";
import Home from "./Home";
import Assess from "./Assess";
import Contact from "./Contact";
import { NotFound } from "./NotFound";
import Roi from "./Roi";
import { About, Approach, Industries, IndustryDetail, InsightDetail, Insights, Lab, SolutionDetail, Solutions, Work } from "./ContentPages";

export default function App() {
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<Home />} />
        <Route path="assess" element={<Assess />} />
        <Route path="contact" element={<Contact />} />
        <Route path="thanks" element={<Navigate to="/contact" replace />} />
        <Route path="solutions" element={<Solutions />} />
        <Route path="solutions/:slug" element={<SolutionDetail />} />
        <Route path="industries" element={<Industries />} />
        <Route path="industries/:slug" element={<IndustryDetail />} />
        <Route path="work" element={<Work />} />
        <Route path="lab" element={<Lab />} />
        <Route path="approach" element={<Approach />} />
        <Route path="about" element={<About />} />
        <Route path="insights" element={<Insights />} />
        <Route path="insights/:slug" element={<InsightDetail />} />
        <Route path="roi" element={<Roi />} />
        {abEnabled() ? <Route path="__ab" element={<main id="main" className="a-main a-page"><div className="a-container"><h1 className="a-h1 a-h1-page">A/B events</h1><AbDashboard /></div></main>} /> : null}
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
