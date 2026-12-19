/**
 * The FileTub logo: an orange tile holding a tub with a file standing in it, then the name set as one word in two
 * weights. Use this wherever the brand appears, so the header, footer, sign-in pages and dashboard all match.
 * `size` is the font size in pixels and the whole lockup scales with it. Styles: .wordmark in app/globals.css.
 * The same tile is the site icon (app/icon.svg); keep the two drawings in step.
 */
export default function Logo({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <span className={`wordmark ${className}`} style={{ fontSize: size }} role="img" aria-label="FileTub">
      <svg className="wm-mark" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
        <rect className="wm-tile" x="1" y="1" width="30" height="30" rx="8.5" />
        <rect className="wm-sheet" x="11" y="6.4" width="10" height="11" rx="2.2" />
        <rect className="wm-tub" x="6" y="14" width="20" height="3.4" rx="1.7" />
        <path className="wm-tub" d="M8.2 18.7h15.6v1.8a5 5 0 0 1-5 5h-5.6a5 5 0 0 1-5-5Z" />
      </svg>
      <span className="wm-name" aria-hidden="true">
        File<b>Tub</b>
      </span>
    </span>
  )
}
