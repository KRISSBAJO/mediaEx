'use client'

import { useEffect, useRef, useState } from 'react'
import Glyph from './Glyph'
import styles from './landing.module.css'

/**
 * "How it works": a three-way switch that drives one product window, with a single caption line beside it.
 * The steps advance on their own while the section is on screen (the orange bar is the timer), pause under the pointer
 * or keyboard focus, and stop for good once one is picked.
 * The window is a drawing of the dashboard, not the live app: it is exposed to assistive tech as one labelled image.
 */
const STEPS = [
  {
    id: 'upload',
    title: 'Upload',
    text: 'Files up to 50 GB, encoded and captioned for you.',
    alt: 'The FileTub library: a grid of video, audio and image files, one still encoding, with the selected video’s details beside it.',
  },
  {
    id: 'review',
    title: 'Review',
    text: 'Nothing goes public until someone approves it.',
    alt: 'The FileTub review queue: three uploads waiting, with Approve and Reject buttons under the selected one.',
  },
  {
    id: 'share',
    title: 'Share',
    text: 'One link or embed, with view counts built in.',
    alt: 'A FileTub video being shared: the player with captions on, a link to copy and its view counts.',
  },
] as const

const RAIL = ['grid', 'upload', 'shield', 'chart', 'code'] as const
const RAIL_ON = [0, 2, 0]
const WAVE = [34, 58, 82, 46, 70, 96, 62, 40, 76, 88, 52, 30, 66, 92, 74, 48, 84, 56, 36, 68, 90, 60, 42, 72]

const ASSETS: { name: string; state: 'ok' | 'busy' | 'wait'; label: string; src?: string; time?: string; zoom?: boolean }[] = [
  { name: 'Flower field.mp4', state: 'ok', label: 'Ready', src: '/tour/flower-a.webp', time: '0:05' },
  { name: 'Stage left.webp', state: 'ok', label: 'Ready', src: '/tour/live-session.webp' },
  { name: 'Closing shot.mov', state: 'busy', label: 'Encoding', src: '/tour/flower-b.webp' },
  { name: 'Encore.wav', state: 'ok', label: 'Ready', time: '3:42' },
  { name: 'Poster.webp', state: 'ok', label: 'Ready', src: '/tour/media-signal.webp' },
  { name: 'Crowd wide.mp4', state: 'wait', label: 'In review', src: '/tour/live-session.webp', time: '1:16', zoom: true },
]

function Mark() {
  return (
    <svg className={styles.railMark} viewBox="0 0 32 32" aria-hidden="true">
      <rect x="1" y="1" width="30" height="30" rx="8.5" fill="var(--accent)" />
      <rect x="11" y="6.4" width="10" height="11" rx="2.2" fill="#fff" opacity=".62" />
      <rect x="6" y="14" width="20" height="3.4" rx="1.7" fill="#fff" />
      <path d="M8.2 18.7h15.6v1.8a5 5 0 0 1-5 5h-5.6a5 5 0 0 1-5-5Z" fill="#fff" />
    </svg>
  )
}

function Library() {
  return (
    <>
      <div className={styles.top}>
        <b>Library</b>
        <span className={`${styles.solid} ${styles.grow}`}>
          <Glyph name="upload" size={14} /> Upload
        </span>
      </div>
      <div className={styles.lib}>
        <div className={styles.assets}>
          {ASSETS.map((a, i) => (
            <div className={styles.asset} key={a.name} data-sel={i === 0}>
              <div className={styles.thumb}>
                {a.src ? (
                  <img src={a.src} alt="" loading="lazy" style={a.zoom ? { objectPosition: '8% 50%', scale: '1.5' } : undefined} />
                ) : (
                  <div className={styles.wave}>
                    {WAVE.map((h, n) => (
                      <i key={n} style={{ height: `${h}%`, ['--i' as string]: n }} />
                    ))}
                  </div>
                )}
                {a.state === 'busy' && (
                  <div className={styles.encode}>
                    <i />
                  </div>
                )}
                {a.time && <span className={styles.time}>{a.time}</span>}
              </div>
              <div className={styles.assetMeta}>
                <b>{a.name}</b>
                <span className={styles.status} data-s={a.state}>
                  {a.label}
                </span>
              </div>
            </div>
          ))}
        </div>
        <div className={styles.inspect}>
          <h3>Flower field.mp4</h3>
          <dl className={styles.rows}>
            <dt>Duration</dt>
            <dd>0:05</dd>
            <dt>Quality</dt>
            <dd>Up to 1080p</dd>
            <dt>Captions</dt>
            <dd>English</dd>
            <dt>Status</dt>
            <dd>
              <span className={styles.status} data-s="ok">
                Ready
              </span>
            </dd>
          </dl>
        </div>
      </div>
    </>
  )
}

function Review() {
  const queue = [
    ['Crowd wide.mp4', '2 min ago', '/tour/live-session.webp'],
    ['Flower field.mp4', '9 min ago', '/tour/flower-a.webp'],
    ['Poster.webp', '1 hour ago', '/tour/media-signal.webp'],
  ]
  return (
    <>
      <div className={styles.top}>
        <b>Review</b>
        <span className={`${styles.chip} ${styles.chipBusy} ${styles.grow}`}>3 pending</span>
      </div>
      <div className={styles.rev}>
        <div className={styles.queue}>
          {queue.map(([name, when, src], i) => (
            <div className={styles.queueRow} key={name} data-sel={i === 0}>
              <div className={styles.thumb}>
                <img src={src} alt="" loading="lazy" />
              </div>
              <div>
                <b>{name}</b>
                <small>{when}</small>
              </div>
            </div>
          ))}
        </div>
        <div className={styles.revMain}>
          <div className={styles.revShot}>
            <img src="/tour/live-session.webp" alt="" loading="lazy" />
          </div>
          <div className={styles.revBar}>
            <b>Crowd wide.mp4</b>
            <div className={styles.revActions}>
              <span className={styles.ghost}>Reject</span>
              <span className={styles.solid}>
                <Glyph name="check" size={14} /> Approve
              </span>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

function Share() {
  return (
    <>
      <div className={styles.top}>
        <b>Flower field.mp4</b>
        <span className={`${styles.chip} ${styles.chipOk} ${styles.grow}`}>Published</span>
      </div>
      <div className={styles.share}>
        <div className={styles.player}>
          <img src="/tour/flower-a.webp" alt="" loading="lazy" />
          <span className={styles.caption}>[A breeze moves through the flowers.]</span>
          <div className={styles.controls}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
              <path d="M7 4.5v15l12-7.5-12-7.5Z" />
            </svg>
            <span className={styles.track} />
            0:02 / 0:05
            <em>CC</em>
          </div>
        </div>
        <div className={styles.sharePane}>
          <div>
            <span className={styles.label}>Share link</span>
            <div className={styles.field}>
              <code>filetub.com/embed/8f2k1c</code>
              <span className={styles.ghost}>
                <Glyph name="copy" size={13} /> Copy
              </span>
            </div>
          </div>
          <div className={styles.toggle}>
            <span>Expires in 24 hours</span>
            <i className={styles.switch} />
          </div>
          <div className={styles.nums}>
            <div>
              <span>Views</span>
              <b>1,284</b>
            </div>
            <div>
              <span>Watch time</span>
              <b>86 h</b>
            </div>
            <div>
              <span>Finished</span>
              <b>61%</b>
            </div>
          </div>
          <svg className={styles.spark} viewBox="0 0 240 34" preserveAspectRatio="none" aria-hidden="true">
            <path
              d="M0 28 20 24 40 26 60 18 80 21 100 13 120 16 140 9 160 12 180 6 200 10 220 4 240 7"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </div>
      </div>
    </>
  )
}

const VIEWS = [Library, Review, Share]

export default function Showcase() {
  const [active, setActive] = useState(0)
  const [auto, setAuto] = useState(true)
  const [seen, setSeen] = useState(false)
  const [hold, setHold] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])

  useEffect(() => {
    const el = root.current
    if (!el) return
    const io = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting), { threshold: 0.3 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const pick = (i: number) => {
    setAuto(false)
    setActive(i)
  }
  const onKey = (e: React.KeyboardEvent) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const next = (active + step + STEPS.length) % STEPS.length
    pick(next)
    tabs.current[next]?.focus()
  }

  return (
    <div
      ref={root}
      className={`${styles.scope} ${auto ? styles.auto : ''} ${!seen || hold ? styles.paused : ''}`}
      onPointerEnter={() => setHold(true)}
      onPointerLeave={() => setHold(false)}
      onFocus={() => setHold(true)}
      onBlur={() => setHold(false)}
    >
      <div className={styles.stepRow}>
        <div className={styles.steps} role="tablist" aria-label="How FileTub works">
          {STEPS.map((s, i) => (
            <button
              key={s.id}
              ref={(el) => {
                tabs.current[i] = el
              }}
              type="button"
              role="tab"
              id={`step-${s.id}`}
              aria-selected={active === i}
              aria-controls={`view-${s.id}`}
              tabIndex={active === i ? 0 : -1}
              className={styles.step}
              onClick={() => pick(i)}
              onKeyDown={onKey}
            >
              <span className={styles.stepNum}>0{i + 1}</span>
              {s.title}
              <i className={styles.bar} onAnimationEnd={() => setActive((i + 1) % STEPS.length)} />
            </button>
          ))}
        </div>
        <p className={styles.stepNote} key={active}>
          {STEPS[active].text}
        </p>
      </div>
      <div className={styles.window}>
        <div className={styles.rail} aria-hidden="true">
          <Mark />
          {RAIL.map((name, i) => (
            <span key={name} className={styles.railItem} data-on={RAIL_ON[active] === i}>
              <Glyph name={name} size={17} />
            </span>
          ))}
        </div>
        <div className={styles.stage}>
          {STEPS.map((s, i) => {
            const View = VIEWS[i]
            return (
              <div
                key={s.id}
                role="tabpanel"
                id={`view-${s.id}`}
                aria-labelledby={`step-${s.id}`}
                className={styles.panel}
                data-on={active === i}
              >
                <div role="img" aria-label={s.alt} style={{ display: 'contents' }}>
                  <View />
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
