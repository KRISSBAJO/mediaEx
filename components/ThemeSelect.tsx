'use client'

import { useSyncExternalStore } from 'react'

export function useLightTheme() {
  return useSyncExternalStore(subscribe, () => document.documentElement.dataset.theme === 'light', () => false)
}

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  return () => observer.disconnect()
}

export default function ThemeSelect() {
  const light = useLightTheme()
  const label = light ? 'Switch to dark mode' : 'Switch to light mode'
  return (
    <button type="button" className="theme-choice" aria-label={label} title={label} onClick={() => {
      const mode = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'
      document.documentElement.dataset.theme = mode
      try { localStorage.setItem('filetub-theme', mode) } catch {}
    }}>
      {/* both icons are rendered and theme.css shows one, so the right icon is there on first paint */}
      <svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path className="tc-moon" d="M20.5 14A8.8 8.8 0 0 1 10 3.5 8.8 8.8 0 1 0 20.5 14Z" />
        <g className="tc-sun"><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" /></g>
      </svg>
    </button>
  )
}
