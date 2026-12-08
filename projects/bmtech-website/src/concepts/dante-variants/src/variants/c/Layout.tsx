import { Outlet } from "react-router-dom";
import { usePageView } from "../../shared-ui";
import { Footer } from "./Footer";
import { Header } from "./Header";

export function Layout() {
  usePageView();
  return (
    <div className="c-app">
      <a href="#main" className="c-skip">Skip to main content</a>
      <Header />
      <Outlet />
      <Footer />
    </div>
  );
}
