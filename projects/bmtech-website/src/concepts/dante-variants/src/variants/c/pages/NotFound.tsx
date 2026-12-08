import { Link } from "react-router-dom";
import { useTitle } from "../useTitle";

export default function NotFound() {
  useTitle("Page not found | BMTech");
  return (
    <main id="main" className="c-main">
      <div className="c-wrap c-stub">
        <h1>We could not find that page</h1>
        <p className="c-muted">The link may be old. These will get you moving again.</p>
        <div className="c-row">
          <Link to="/" className="c-btn c-btn--primary">Back to home</Link>
          <Link to="/assessment" className="c-btn c-btn--ghost">Get my AI fit assessment</Link>
        </div>
      </div>
    </main>
  );
}
