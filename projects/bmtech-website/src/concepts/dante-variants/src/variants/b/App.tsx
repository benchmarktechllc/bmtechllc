import { Link, Route, Routes } from "react-router-dom";
import { AbDashboard, abEnabled } from "../../shared-ui";
import Layout from "./Layout";
import Home from "./Home";
import Roi from "./Roi";
import { Page } from "./ui";
import Start from "./Start";
import Solutions, { SolutionPage } from "./Solutions";
import Industries from "./Industries";
import Lab, { LabDemoPage } from "./Lab";
import Work from "./Work";
import Team from "./Team";
import Approach from "./Approach";
import Insights, { InsightPage } from "./Insights";
import { useDisplayFont } from "./art";

export default function App() {
  useDisplayFont();
  return (
    <Routes>
      {abEnabled() ? <Route path="/__ab" element={<main id="main"><h1>A/B dashboard</h1><AbDashboard /></main>} /> : null}
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="lab" element={<Lab />} />
        <Route path="lab/:demo" element={<LabDemoPage />} />
        <Route path="solutions" element={<Solutions />} />
        <Route path="solutions/:slug" element={<SolutionPage />} />
        <Route path="industries" element={<Industries />} />
        <Route path="work" element={<Work />} />
        <Route path="roi" element={<Roi />} />
        <Route path="approach" element={<Approach />} />
        <Route path="team" element={<Team />} />
        <Route path="insights" element={<Insights />} />
        <Route path="insights/:slug" element={<InsightPage />} />
        <Route path="start" element={<Start />} />
        <Route path="*" element={<Page title="Page not found" index="404" h1="That page does not exist" lede={<Link to="/" className="b-link">Back to the home page</Link>}><></></Page>} />
      </Route>
    </Routes>
  );
}
