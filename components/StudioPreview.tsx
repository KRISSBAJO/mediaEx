'use client'

import { useEffect, useRef, useState } from 'react'
import DaylightSignal from './DaylightSignal'
import { useLightTheme } from './ThemeSelect'
import HeroScene from './HeroScene'
import styles from './StudioPreview.module.css'

const clip = '/tour/flower.mp4'
const chapters = ['Upload', 'Captions', 'Playback'] as const
const durations = [6000, 7000, 7000]

export default function StudioPreview() {
  const light = useLightTheme()
  const [stage, setStage] = useState(-1)
  const [running, setRunning] = useState(false)
  const [failed, setFailed] = useState(false)
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const remaining = useRef(0)
  useEffect(() => {
    remaining.current = durations[stage] ?? 0
  }, [stage])
  useEffect(() => {
    if (!running || stage < 0 || stage >= chapters.length) return
    const started = performance.now()
    const timer = window.setTimeout(() => setStage(stage + 1), remaining.current)
    return () => {
      window.clearTimeout(timer)
      remaining.current = Math.max(0, remaining.current - (performance.now() - started))
    }
  }, [stage, running])
  return <div className={styles.shell}>
    <section className={styles.hero} aria-labelledby="studio-title">
      <div className={styles.copy}>
        <h1 id="studio-title">Upload once.<br /><em>Ready to share.</em></h1>
        <p>Bring your footage into FileTub, review it with your team, and share a player that works across screens.</p>
        <a className="btn btn-primary btn-lg" href="/sign-up">Start free <span aria-hidden="true">↗</span></a>
      </div>
      <div id="tour" className={styles.tour} aria-label="FileTub product tour">
        <div className={styles.screen}>
          {stage === -1 ? <img className={styles.video} src="/tour/media-signal.webp" alt="" fetchPriority="high" /> : <video key={stage === chapters.length ? "sample" : "tour"} className={styles.video} aria-label="Flower field sample film" poster="/tour/media-signal.webp"
            preload="auto" playsInline muted autoPlay={stage < chapters.length} loop={stage < chapters.length} controls
            onPlaying={() => setRunning(true)} onWaiting={() => setRunning(false)} onPause={() => setRunning(false)}
            onError={() => { setFailed(true); setRunning(false) }}>
            <source src="/tour/flower.webm" type="video/webm" />
            <source src={clip} type="video/mp4" onError={() => { setFailed(true); setRunning(false) }} />
          </video>}
          {stage === -1 && <button className={styles.play} aria-label="Watch the FileTub product tour" onClick={() => { setFailed(false); setStage(0) }}>
            {/* Both backdrops are in the server's HTML and the stylesheet shows the one for the theme, which is set before
                first paint, so a light-mode reload never flashes the dark card. Only the matching canvas is mounted. */}
            <span className={styles.daylight}>{mounted && light && <DaylightSignal />}</span>
            <span className={styles.prism}>{mounted && !light && <HeroScene mode="panel" />}</span>
            <span className={styles.cta}>
              <span className={styles.ctaIcon}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.6 5.7v12.6a.9.9 0 0 0 1.36.77l10.3-6.3a.9.9 0 0 0 0-1.54L9.96 4.93a.9.9 0 0 0-1.36.77Z" /></svg></span>
              <span className={styles.ctaText}><b>Watch the tour</b><small>20 seconds</small></span>
            </span>
          </button>}
          {stage >= 0 && stage < 3 && <>
            <button className={styles.close} aria-label="Close tour" onClick={() => { setRunning(false); setStage(-1) }}>×</button>
            {failed ? <p className={styles.scene} role="alert">Video unavailable. <a href={clip}>Open the sample film</a></p> : <div className={styles.scene} key={stage}>
              {stage === 0 ? <><small>Library / New asset</small><b>Flower field.mp4</b><div className={styles.progress} /></> :
               stage === 1 ? <><small>Caption preview · 00:02</small><b>[A breeze moves through the flowers.]</b></> :
               <><small>Published player</small><b>Flower field</b></>}
            </div>}
          </>}
        </div>
        {stage >= 0 && <div className={styles.strip}>
          {stage === 3 ?
            <><b>Play the sample film</b><button onClick={() => { setFailed(false); setStage(0) }}>Replay tour ↺</button></> :
            chapters.map((name,i) => <button key={name} aria-pressed={stage === i} onClick={() => setStage(i)}>{name}</button>)}
        </div>}
      </div>
    </section>
  </div>
}
