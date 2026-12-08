import { Link } from "react-router-dom";
import { Placeholder } from "../../shared-ui";
import { company, ORG_URL } from "../../content";

export function Footer() {
  return (
    <footer className="c-footer">
      <div className="c-wrap">
        <div className="c-footer__grid">
          <div className="c-footer__brand">
            <span className="c-logo"><img src={`${import.meta.env.BASE_URL}brand/favicon.svg`} alt="" width="40" height="28" /><span>BMTech</span></span>
            <p>{company.tagline}</p>
          </div>
          <nav aria-label="Explore">
            <h2>Explore</h2>
            <ul>
              <li><Link to="/solutions">Solutions</Link></li>
              <li><Link to="/work">Work</Link></li>
              <li><Link to="/approach">Approach</Link></li>
              <li><Link to="/experts">Experts</Link></li>
              <li><Link to="/insights">Insights</Link></li>
            </ul>
          </nav>
          <nav aria-label="Next steps">
            <h2>Next steps</h2>
            <ul>
              <li><Link to="/assessment">AI fit assessment</Link></li>
              <li><Link to="/book">Book a call</Link></li>
              <li><a href={ORG_URL} target="_blank" rel="noreferrer">Our work on GitHub</a></li>
            </ul>
          </nav>
        </div>
        <div className="c-footer__base">
          <span>BMTech · {company.location}</span>
          <span><Placeholder id="PH-06" /></span>
        </div>
      </div>
    </footer>
  );
}
