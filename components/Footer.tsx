import Logo from './Logo'

// only places that exist: sections, pages and the dashboard
const COLUMNS = [
  { h: 'Product', l: [['How it works', '/#features'], ['Platform', '/#platform'], ['Take the tour', '/#tour'], ['Pricing', '/pricing']] },
  { h: 'Developers', l: [['API overview', '/#developers'], ['Try a live upload', '/#live-upload'], ['API keys and webhooks', '/dashboard/developers']] },
  { h: 'Account', l: [['Start free', '/sign-up'], ['Sign in', '/sign-in'], ['Dashboard', '/dashboard']] },
]

export default function Footer() {
  return (
    <footer className="footer" id="footer">
      {/* one row: who we are and the way in on the left, the three link columns beside it */}
      <div className="footer-main">
        <div className="footer-intro">
          <a href="/" className="brand" aria-label="FileTub home">
            <Logo size={26} />
          </a>
          <p>The media cloud for creators and studios. Start with 100 GB free, no card needed.</p>
          <div className="footer-intro-row">
            <a href="/sign-up" className="btn btn-primary btn-sm">
              Start free
            </a>
            <a href="/pricing" className="link-arrow">
              See pricing
            </a>
          </div>
        </div>
        <nav className="footer-nav" aria-label="Footer">
          {COLUMNS.map((c, i) => (
            <div key={c.h} className="fcol">
              <h4>
                <b>0{i + 1}</b> {c.h}
              </h4>
              <ul>
                {c.l.map(([x, href]) => (
                  <li key={x}>
                    <a href={href}>{x}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      <div className="footer-mark" aria-hidden="true">
        <span>
          File<em>Tub</em>
        </span>
        <i />
      </div>

      <div className="footer-base">
        <span className="footer-legal">
          © {new Date().getFullYear()} MediaEX, Inc.
          <a href="/terms">Terms</a>
          <a href="/privacy">Privacy</a>
        </span>
        <div className="footer-social">
          <a href="#top" className="footer-up" aria-label="Back to top">
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M8 13V3m-4 4 4-4 4 4" />
            </svg>
          </a>
        </div>
      </div>
    </footer>
  )
}
