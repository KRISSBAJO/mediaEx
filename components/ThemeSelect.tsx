'use client'

import { useEffect, useState } from 'react'

const key = 'filetub-theme'
type Preference = 'system' | 'light' | 'dark'

export default function ThemeSelect() {
  const [mode, setMode] = useState<Preference>('system')
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)')
    function sync() {
      let saved: string | null = null
      try { saved = localStorage.getItem(key) } catch {}
      const value = saved === 'dark' || saved === 'light' ? saved : 'system'
      setMode(value)
      document.documentElement.dataset.theme = value === 'system' ? (media.matches ? 'dark' : 'light') : value
    }
    sync()
    media.addEventListener('change', sync)
    window.addEventListener('storage', sync)
    return () => {
      media.removeEventListener('change', sync)
      window.removeEventListener('storage', sync)
    }
  }, [])
  function choose(value: Preference) {
    setMode(value)
    document.documentElement.dataset.theme = value === 'system' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : value
    try { localStorage.setItem(key, value) } catch {}
  }
  return (
    <label className="theme-choice" title="Appearance">
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17Z" fill="currentColor" stroke="none"/></svg>
      <select aria-label="Appearance" value={mode} onChange={e => choose(e.target.value as Preference)}>
        <option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option>
      </select>
    </label>
  )
}
