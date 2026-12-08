import { Route, Routes } from "react-router-dom";
import { AbDashboard, abEnabled } from "../../shared-ui";
import { Layout } from "./Layout";
import Home from "./pages/Home";
import Book from "./pages/Book";
import Roi from "./pages/Roi";
import Assessment from "./pages/Assessment";
import Plan from "./pages/Plan";
import NotFound from "./pages/NotFound";
import { Solutions, SolutionDetail } from "./pages/Solutions";
import { Work } from "./pages/Work";
import ExpertsPage from "./pages/Experts";
import { Insights, InsightDetail } from "./pages/Insights";
import Approach from "./pages/Approach";
import "./tokens.css";
import "./c.css";

export default function App() {
  return (
    <Routes>
      {abEnabled() ? <Route path="__ab" element={<AbDashboard />} /> : null}
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="book" element={<Book />} />
        <Route path="assessment" element={<Assessment />} />
        <Route path="assessment/plan" element={<Plan />} />
        <Route path="for/:slug" element={<Home />} />
        <Route path="solutions" element={<Solutions />} />
        <Route path="solutions/:slug" element={<SolutionDetail />} />
        <Route path="work" element={<Work />} />
        <Route path="experts" element={<ExpertsPage />} />
        <Route path="insights" element={<Insights />} />
        <Route path="insights/:slug" element={<InsightDetail />} />
        <Route path="approach" element={<Approach />} />
        <Route path="roi" element={<Roi />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
