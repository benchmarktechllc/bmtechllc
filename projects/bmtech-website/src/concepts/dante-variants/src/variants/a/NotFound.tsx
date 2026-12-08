import { Link } from "react-router-dom";
import { Page } from "./ui";

export function NotFound() {
  return (
    <Page title="Page not found" lede="That address does not match a page on this site.">
      <p><Link to="/" className="a-link" data-nav="/">Back to the home page <span aria-hidden="true">→</span></Link></p>
    </Page>
  );
}

/** /thanks has no state of its own: the success screen lives on /contact, so send visitors there. */
export { Navigate as Redirect } from "react-router-dom";
