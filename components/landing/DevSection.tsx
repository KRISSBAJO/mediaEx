'use client'

import { useEffect, useRef, useState } from 'react'
import UploadDemo from '@/components/UploadDemo'
import Glyph from './Glyph'
import styles from './landing.module.css'

const API = 'https://filetub.com/api/v1'

/** The same three samples the dashboard's Developers page shows, so the landing page never promises a different API. */
const SAMPLES = [
  {
    id: 'upload',
    tab: 'Upload a file',
    lang: 'Shell · curl',
    note: 'An upload is three calls: start it, send the file, then mark it complete.',
    code: `# 1 · start: tells you where to send the file
curl -X POST ${API}/uploads \\
  -H "Authorization: Bearer $MEDIAEX_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"fileName":"launch.mp4","size":48211337}'

# 2 · PUT the file to upload.url from that answer
curl -X PUT "$UPLOAD_URL" --data-binary @launch.mp4

# 3 · queue it; asset.ready arrives by webhook when it can stream
curl -X POST ${API}/uploads/$ASSET_ID/complete \\
  -H "Authorization: Bearer $MEDIAEX_KEY"`,
  },
  {
    id: 'list',
    tab: 'List assets',
    lang: 'Shell · curl',
    note: 'Lists the newest assets, then searches them the way the library does.',
    code: `curl ${API}/assets?limit=10 \\
  -H "Authorization: Bearer $MEDIAEX_KEY"

# search like the library: q, folder, type, status, tags, sort
curl "${API}/assets?q=launch&type=video&status=ready" \\
  -H "Authorization: Bearer $MEDIAEX_KEY"`,
  },
  {
    id: 'verify',
    tab: 'Verify a webhook',
    lang: 'Node.js',
    note: 'Checks that a webhook really came from FileTub and is not a replay.',
    code: `import { createHmac, timingSafeEqual } from 'node:crypto'

// call with the raw request body, before any JSON parsing
export function verifyMediaEX(rawBody, header, secret) {
  const { t, v1 } = Object.fromEntries(header.split(',').map((p) => p.split('=')))
  if (Math.abs(Date.now() / 1000 - Number(t)) > 300) return false // too old
  const expected = createHmac('sha256', secret).update(\`\${t}.\${rawBody}\`).digest()
  const given = Buffer.from(v1 ?? '', 'hex')
  return given.length === expected.length && timingSafeEqual(given, expected)
}`,
  },
] as const

const POINTS = [
  { icon: 'key', title: 'Scoped keys', text: 'Read, upload or full access. One key per service.' },
  { icon: 'bolt', title: 'Signed webhooks', text: 'Know the moment an asset is ready to stream.' },
  { icon: 'image', title: 'Images by URL', text: 'Resize and reformat by changing the address.' },
] as const

/** Dims comment lines and tints quoted strings: enough colour to scan the sample, with no highlighter to ship. */
function paint(code: string) {
  return code.split('\n').map((line, n) => {
    const trimmed = line.trimStart()
    if (trimmed.startsWith('#') || trimmed.startsWith('//')) return <i key={n}>{line + '\n'}</i>
    const parts = line.split(/("[^"]*"|'[^']*')/g)
    return (
      <span key={n}>
        {parts.map((part, k) => (/^["']/.test(part) ? <em key={k}>{part}</em> : part))}
        {'\n'}
      </span>
    )
  })
}

export default function DevSection() {
  const [active, setActive] = useState(0)
  const [copied, setCopied] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const sample = SAMPLES[active]
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(sample.code)
      setCopied(true)
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // clipboard blocked: the code is still selectable
    }
  }
  const onKey = (e: React.KeyboardEvent) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const next = (active + step + SAMPLES.length) % SAMPLES.length
    setActive(next)
    setCopied(false)
    tabs.current[next]?.focus()
  }

  return (
    <div className={styles.scope}>
      <div className={styles.dev}>
        <div data-reveal>
          <ul className={styles.devList}>
            {POINTS.map((p) => (
              <li key={p.title}>
                <span className={styles.fIcon}>
                  <Glyph name={p.icon} size={19} />
                </span>
                <b>{p.title}</b>
                <span>{p.text}</span>
              </li>
            ))}
          </ul>
          <div className={styles.devActions}>
            <a href="/dashboard/developers" className="btn btn-primary">
              Get an API key
            </a>
            <a href="#live-upload" className="link-arrow">
              Try a live upload
              <svg className="arrow" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M3 8h9m-4-4 4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </a>
          </div>
        </div>

        <div className={styles.code} data-reveal style={{ ['--d' as string]: '90ms' }}>
          <div className={styles.codeTop} role="tablist" aria-label="Code samples">
            {SAMPLES.map((s, i) => (
              <button
                key={s.id}
                ref={(el) => {
                  tabs.current[i] = el
                }}
                type="button"
                role="tab"
                id={`sample-${s.id}`}
                aria-selected={active === i}
                aria-controls="sample-code"
                tabIndex={active === i ? 0 : -1}
                className={styles.codeTab}
                onClick={() => {
                  setActive(i)
                  setCopied(false)
                }}
                onKeyDown={onKey}
              >
                {s.tab}
              </button>
            ))}
            <button type="button" className={styles.copy} data-done={copied} onClick={() => void copy()}>
              <Glyph name={copied ? 'check' : 'copy'} size={14} />
              <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <pre className={styles.codeBody} id="sample-code" role="tabpanel" aria-labelledby={`sample-${sample.id}`} tabIndex={0}>
            <code>{paint(sample.code)}</code>
          </pre>
          <div className={styles.codeFoot}>
            <span>{sample.note}</span>
            <code>{sample.lang}</code>
          </div>
        </div>
      </div>

      <div className={styles.try} data-reveal>
        <div>
          <h3>Or try it with a real file.</h3>
          <p>Sign in, pick a file and watch it go from upload to playback.</p>
        </div>
        <UploadDemo />
      </div>
    </div>
  )
}
