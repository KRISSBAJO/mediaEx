'use client'

import ThemeSelect from '@/components/ThemeSelect'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Logo from '@/components/Logo'
import { authClient, authMessage } from '@/lib/auth-client'
import type { AssetPage, MediaAsset, WorkspaceAssetSummary } from '@/lib/media/types'
import { bytes } from '@/lib/sample'
import { AccountProvider, useAccount, type Account } from './account'
import { LibraryProvider, useLibrary } from './library'
import { MediaProvider, useMedia } from './media'
import Icon from './Icon'
import SideNav, { wsHue } from './SideNav'
import { Avatar, Meter, Toaster, toast } from './ui'


const NAV = [
  {
    group: 'Workspace',
    items: [
      { href: '/dashboard', label: 'Overview', icon: 'overview' },
      { href: '/dashboard/library', label: 'Library', icon: 'library' },
      { href: '/dashboard/uploads', label: 'Uploads', icon: 'upload' },
      { href: '/dashboard/workflows', label: 'Workflows', icon: 'layers' },
      { href: '/dashboard/review', label: 'Review', icon: 'shieldCheck' },
      { href: '/dashboard/trash', label: 'Trash', icon: 'trash' },
    ],
  },
  {
    group: 'Insights',
    items: [
      { href: '/dashboard/analytics', label: 'Analytics', icon: 'analytics' },
      { href: '/dashboard/usage', label: 'Storage & usage', icon: 'gauge' },
    ],
  },
  {
    group: 'Tools',
    items: [
      { href: '/dashboard/developers', label: 'Developers', icon: 'code' },
      { href: '/dashboard/settings', label: 'Settings', icon: 'settings' },
    ],
  },
]
const ALL_PAGES = NAV.flatMap((g) => g.items)

function isActive(path: string, href: string) {
  return href === '/dashboard' ? path === '/dashboard' : path === href || path.startsWith(`${href}/`)
}

/* The desktop sidebar can fold down to a rail of icons. The choice lives on <html data-side> (set before first paint
   by the script in app/layout.tsx, so a folded sidebar never flashes open) and in localStorage under SIDE_STORE. */
const SIDE_STORE = 'filetub-sidebar'

function useOutside(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const on = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && close()
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close()
    document.addEventListener('pointerdown', on)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', on)
      document.removeEventListener('keydown', key)
    }
  }, [open, close])
  return ref
}

/* ------------------------------------------------ sidebar */
function Sidebar({ collapsed, toggleKeys, onToggle, onNavigate, onNewWorkspace }: { collapsed: boolean; toggleKeys: string; onToggle: () => void; onNavigate?: () => void; onNewWorkspace: () => void }) {
  const path = usePathname()
  const router = useRouter()
  const { user, workspace, workspaces } = useAccount()
  const [ws, setWs] = useState(false)
  const [me, setMe] = useState(false)
  const [busy, setBusy] = useState(false)

  const switchTo = async (id: string) => {
    setWs(false)
    if (id === workspace.id) return
    setBusy(true)
    const { error } = await authClient.organization.setActive({ organizationId: id })
    setBusy(false)
    if (error) return toast(authMessage(error, 'Couldn’t switch workspace'))
    router.refresh()
  }
  const signOut = async () => {
    setMe(false)
    await authClient.signOut()
    router.replace('/sign-in')
    router.refresh()
  }
  const wsRef = useOutside(ws, () => setWs(false))
  const meRef = useOutside(me, () => setMe(false))
  const { summary } = useMedia()
  const counts: Record<string, number> = {
    '/dashboard/library': summary.uploaded,
    '/dashboard/uploads': summary.active,
    '/dashboard/review': summary.pending,
  }
  const used = summary.committedBytes

  return (
    <div className="side-inner">
      <div className="side-top">
        <Link href="/" className="brand side-brand" onClick={onNavigate}>
          <Logo size={20} />
        </Link>
        <button type="button" className="side-toggle" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-pressed={collapsed} onClick={onToggle}>
          <Icon name="sidebar" size={17} />
          <span className="side-tip" aria-hidden="true">{collapsed ? 'Expand' : 'Collapse'} <kbd>{toggleKeys}</kbd></span>
        </button>
      </div>

      <div className="menu-wrap" ref={wsRef}>
        <button type="button" className="ws" aria-label={collapsed ? `${workspace.name}, switch workspace` : undefined} aria-haspopup="menu" aria-expanded={ws} onClick={() => setWs((o) => !o)}>
          <span className="ws-mark" style={{ '--h': wsHue(workspace.id) } as React.CSSProperties}>{workspace.initial}</span>
          <span className="ws-text">
            <b>{workspace.name}</b>
            <em>{busy ? 'Switching…' : `${workspace.role[0].toUpperCase()}${workspace.role.slice(1)} · ${workspace.plan.name}`}</em>
          </span>
          <Icon name="updown" size={15} />
        </button>
        {ws && (
          <div className="menu" role="menu">
            <span className="menu-label">Workspaces</span>
            {workspaces.map((w) => (
              <button key={w.id} type="button" role="menuitem" onClick={() => switchTo(w.id)}>
                <span className="ws-mark sm" style={{ '--h': wsHue(w.id) } as React.CSSProperties}>{w.initial}</span>
                {w.name}
                {w.id === workspace.id && <Icon name="check" size={15} className="menu-check" />}
              </button>
            ))}
            <hr />
            <button type="button" role="menuitem" onClick={() => (setWs(false), onNewWorkspace())}>
              <Icon name="plus" size={15} /> New workspace
            </button>
          </div>
        )}
      </div>

      <SideNav
        label="Dashboard"
        onNavigate={onNavigate}
        isActive={(href) => isActive(path, href)}
        groups={[
          ...NAV.map(g => ({ ...g, items: [
            ...g.items.map(it => ({ ...it, count: counts[it.href] })),
            ...(g.group === 'Tools' ? [{ href: '/#developers', label: 'API overview', icon: 'book', external: true }] : []),
          ] })),
        ]}
      />

      <div className="side-foot">
        <div className="usage">
          <div className="usage-row">
            <span>Storage</span>
            <b>
              {used ? bytes(used) : '0 GB'} <i>of {bytes(workspace.plan.storageLimit)}</i>
            </b>
          </div>
          <Meter value={used} max={workspace.plan.storageLimit} />
          <Link href="/dashboard/settings?tab=billing" className="usage-link" onClick={onNavigate}>
            <span className="usage-plan">{workspace.plan.name}</span>
            {workspace.plan.id === 'studio' ? 'Manage plan' : 'Upgrade'} <Icon name="arrowRight" size={13} />
          </Link>
        </div>

        <div className="menu-wrap" ref={meRef}>
          <button type="button" className="me" aria-label={collapsed ? `${user.name}, account menu` : undefined} aria-haspopup="menu" aria-expanded={me} onClick={() => setMe((o) => !o)}>
            <Avatar initials={user.initials} size={30} />
            <span className="ws-text">
              <b>{user.name}</b>
              <em>{user.email}</em>
            </span>
            <Icon name="updown" size={15} />
          </button>
          {me && (
            <div className="menu menu-up" role="menu">
              <Link href="/dashboard/settings?tab=account" role="menuitem" onClick={() => (setMe(false), onNavigate?.())}>
                <Icon name="settings" size={15} /> Account settings
              </Link>
              <Link href="/" role="menuitem" onClick={() => setMe(false)}>
                <Icon name="external" size={15} /> FileTub home
              </Link>
              {user.isAdmin && (
                <Link href="/admin" role="menuitem" onClick={() => setMe(false)}>
                  <Icon name="shield" size={15} /> Site admin
                </Link>
              )}
              <hr />
              <button type="button" role="menuitem" onClick={signOut}>
                <Icon name="logout" size={15} /> Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------ command menu (Ctrl / ⌘ K) */
type Cmd = { id: string; group: string; label: string; hint?: string; icon: string; run: () => void }

function CommandMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter()
  const [q, setQ] = useState('')
  const [i, setI] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const { assets } = useMedia()
  const { folders, collections, folderPath } = useLibrary()
  const [matches, setMatches] = useState<{ query: string; assets: MediaAsset[] } | null>(null)
  const term = q.trim()
  useEffect(() => {
    if (!open || !term) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ view: 'page', q: term })
        const response = await fetch(`/api/assets?${params}`, { signal: controller.signal, cache: 'no-store' })
        if (!response.ok) return
        const { assets } = await response.json() as AssetPage
        if (!controller.signal.aborted) setMatches({ query: term, assets })
      } catch { /* the full Library search also exposes retry */ }
    }, 180)
    return () => { clearTimeout(timer); controller.abort() }
  }, [term, open])

  const cmds = useMemo<Cmd[]>(() => {
    const go = (href: string) => () => router.push(href)
    return [
      ...ALL_PAGES.map((p) => ({ id: p.href, group: 'Pages', label: p.label, icon: p.icon, run: go(p.href) })),
      { id: 'a-upload', group: 'Actions', label: 'Upload files', icon: 'upload', hint: 'U', run: go('/dashboard/uploads') },
      { id: 'a-key', group: 'Actions', label: 'Create API key', icon: 'key', run: go('/dashboard/developers?new=1') },
      { id: 'a-invite', group: 'Actions', label: 'Invite a teammate', icon: 'users', run: go('/dashboard/settings?tab=team') },
      ...folders.map((f) => ({
        id: f.id,
        group: 'Folders',
        label: folderPath(f.id).map((x) => x.name).join(' / '),
        icon: 'library',
        hint: String(f.assetCount),
        run: go(`/dashboard/library?folder=${f.id}`),
      })),
      ...collections.map((c) => ({ id: c.id, group: 'Collections', label: c.name, icon: 'layers', hint: String(c.assetCount), run: go(`/dashboard/library?collection=${c.id}`) })),
      ...assets.map((a) => ({ id: a.id, group: 'Assets', label: a.title, icon: a.type, hint: a.status, run: go(`/dashboard/library/${a.id}`) })),
    ]
  }, [router, assets, folders, collections, folderPath])

  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (!s) return cmds.filter(c => c.group === 'Pages' || c.group === 'Actions').concat(cmds.filter(c => c.group === 'Assets').slice(0, 4)).slice(0, 16)
    const navigation = cmds.filter(c => c.group !== 'Assets' && c.label.toLowerCase().includes(s))
    const assets = matches?.query === term ? matches.assets.map(a => ({
      id: a.id, group: 'Assets', label: a.title, icon: a.type, hint: a.status, run: () => router.push(`/dashboard/library/${a.id}`),
    })) : cmds.filter(c => c.group === 'Assets' && c.label.toLowerCase().includes(s))
    return [...navigation, ...assets].slice(0, 15).concat({
      id: 'library-search', group: 'Library', label: `Search library for "${term}"`, icon: 'search',
      run: () => router.push(`/dashboard/library?${new URLSearchParams({ q: term })}`),
    })
  }, [q, term, matches, router, cmds])

  useEffect(() => {
    if (open) {
      setQ('')
      setI(0)
      requestAnimationFrame(() => inputRef.current?.focus())
    }
  }, [open])
  useEffect(() => setI(0), [q])

  if (!open) return null

  const run = (c?: Cmd) => {
    if (!c) return
    onClose()
    c.run()
  }
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') setI((x) => Math.min(list.length - 1, x + 1))
    else if (e.key === 'ArrowUp') setI((x) => Math.max(0, x - 1))
    else if (e.key === 'Enter') run(list[i])
    else if (e.key === 'Escape') onClose()
    else return
    e.preventDefault()
  }

  let lastGroup = ''
  return (
    <div className="cmdk-scrim" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="cmdk" role="dialog" aria-modal="true" aria-label="Search and commands">
        <div className="cmdk-input">
          <Icon name="search" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKey}
            placeholder="Search assets, pages and actions…"
            role="combobox"
            aria-expanded="true"
            aria-controls="cmdk-list"
            aria-activedescendant={list[i] ? `cmd-${list[i].id}` : undefined}
          />
          <kbd>Esc</kbd>
        </div>
        <div className="cmdk-list" id="cmdk-list" role="listbox">
          {list.length === 0 && <p className="cmdk-empty">No results for “{q}”.</p>}
          {list.map((c, idx) => {
            const head = c.group !== lastGroup
            lastGroup = c.group
            return (
              <div key={c.id}>
                {head && <span className="cmdk-group">{c.group}</span>}
                <button
                  id={`cmd-${c.id}`}
                  type="button"
                  role="option"
                  aria-selected={idx === i}
                  className={idx === i ? 'is-on' : ''}
                  onPointerMove={() => setI(idx)}
                  onClick={() => run(c)}
                >
                  <Icon name={c.icon} size={16} />
                  <span>{c.label}</span>
                  {c.hint && <em>{c.hint}</em>}
                </button>
              </div>
            )
          })}
        </div>
        <div className="cmdk-foot">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> to move
          </span>
          <span>
            <kbd>↵</kbd> to open
          </span>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------ top bar */
function crumbs(path: string, workspaceName: string, assets: MediaAsset[]) {
  const out: { href: string; label: string }[] = [{ href: '/dashboard', label: workspaceName }]
  const parts = path.split('/').filter(Boolean).slice(1)
  let href = '/dashboard'
  for (const p of parts) {
    href += `/${p}`
    const page = ALL_PAGES.find((x) => x.href === href)
    out.push({ href, label: page?.label ?? assets.find((a) => a.id === p)?.title ?? 'Asset' })
  }
  if (out.length === 1) out.push({ href: '/dashboard', label: 'Overview' })
  return out
}

export default function Shell({ account, initialAssets, initialSummary, children }: { account: Account; initialAssets: MediaAsset[]; initialSummary: WorkspaceAssetSummary; children: React.ReactNode }) {
  return (
    <AccountProvider value={account}>
      {/* keyed by workspace so switching workspaces starts from that workspace's media */}
      <MediaProvider key={account.workspace.id} initial={initialAssets} initialSummary={initialSummary}>
        <LibraryProvider>
          <ShellInner>{children}</ShellInner>
        </LibraryProvider>
      </MediaProvider>
    </AccountProvider>
  )
}

function ShellInner({ children }: { children: React.ReactNode }) {
  const account = useAccount()
  const { assets, summary } = useMedia()
  const failed = summary.failed
  const path = usePathname()
  const [drawer, setDrawer] = useState(false)
  const [cmd, setCmd] = useState(false)
  const [mac, setMac] = useState(false)
  const [newWs, setNewWs] = useState(false)

  const [collapsed, setCollapsed] = useState(false)
  const flipSide = useCallback(() => {
    const root = document.documentElement
    const next = root.dataset.side !== 'collapsed'
    root.dataset.side = next ? 'collapsed' : 'open'
    try { localStorage.setItem(SIDE_STORE, next ? 'collapsed' : 'open') } catch { /* private mode: the choice lasts for this visit */ }
    setCollapsed(next)
  }, [])

  useEffect(() => {
    setMac(/Mac|iPhone|iPad/.test(navigator.platform))
    setCollapsed(document.documentElement.dataset.side === 'collapsed')
    const on = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCmd((o) => !o)
      }
      // Ctrl / ⌘ B folds the sidebar, unless the keys belong to a text field (bold) or the phone drawer is in use
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'b') {
        const el = e.target as HTMLElement | null
        if (el?.closest('input, textarea, select, [contenteditable="true"]') || !matchMedia('(min-width: 961px)').matches) return
        e.preventDefault()
        flipSide()
      }
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [flipSide])

  useEffect(() => setDrawer(false), [path])
  useEffect(() => {
    if (!drawer) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setDrawer(false)
    window.addEventListener('keydown', key)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', key)
    }
  }, [drawer])

  const trail = crumbs(path, account.workspace.name, assets)
  const imp = account.impersonation
  const suspended = account.workspace.suspended

  return (
    <>
    {imp && <ImpersonationBar name={account.user.name} email={account.user.email} by={imp.by} expiresAt={imp.expiresAt} />}
    <div className={`app workspace-app ${drawer ? 'drawer-open' : ''}`}>
      <aside className="side workspace-side" aria-label="Sidebar">
        <Sidebar collapsed={collapsed} toggleKeys={mac ? '⌘ B' : 'Ctrl B'} onToggle={flipSide} onNavigate={() => setDrawer(false)} onNewWorkspace={() => setNewWs(true)} />
      </aside>
      <div className="side-scrim" onClick={() => setDrawer(false)} aria-hidden="true" />

      <div className="main">
        <header className="topbar">
          <button type="button" className="icon-btn top-burger" aria-label="Open menu" onClick={() => setDrawer(true)}>
            <Icon name="menu" />
          </button>
          <nav className="crumbs" aria-label="Breadcrumb">
            {trail.map((c, i) => (
              <span key={`${c.href}-${i}`}>
                {i > 0 && <Icon name="chevron" size={14} />}
                {i === trail.length - 1 ? (
                  <b aria-current="page">{c.label}</b>
                ) : (
                  <Link href={c.href} className={i === 0 ? 'crumb-ws' : ''}>
                    {c.label}
                  </Link>
                )}
              </span>
            ))}
          </nav>
          <div className="top-actions">
            <ThemeSelect />
            <button type="button" className="search-btn" onClick={() => setCmd(true)}>
              <Icon name="search" size={16} />
              <span>Search</span>
              <kbd>{mac ? '⌘' : 'Ctrl'} K</kbd>
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label={failed ? `Notifications, ${failed} unread` : 'Notifications'}
              onClick={() => toast(failed ? `${failed} asset${failed > 1 ? 's' : ''} failed processing — see Library › Needs attention` : 'You’re all caught up')}
            >
              <Icon name="bell" />
              {failed > 0 && <i className="bell-dot" />}
            </button>
            <Link href="/dashboard/uploads" className="btn btn-primary btn-sm top-upload">
              <Icon name="upload" size={16} />
              <span>Upload</span>
            </Link>
          </div>
        </header>
        <main className="content workspace-content">
          {suspended ? (
            <div className="suspended-screen" role="alert">
              <div>
                <Icon name="alert" size={26} />
                <h1>This workspace is suspended</h1>
                <p>
                  {suspended.reason ? `${suspended.reason}. ` : ''}Its media isn’t playing for anyone outside the workspace, and nothing new can be uploaded or encoded. Contact FileTub
                  support to sort it out. You can switch to another workspace from the menu.
                </p>
              </div>
            </div>
          ) : (
            children
          )}
        </main>
      </div>

      <CommandMenu open={cmd} onClose={() => setCmd(false)} />
      {newWs && <NewWorkspace onClose={() => setNewWs(false)} />}
      <Toaster />
    </div>
    </>
  )
}

/** Shown on every dashboard page while a site admin is signed in as someone else. */
function ImpersonationBar({ name, email, by, expiresAt }: { name: string; email: string; by: string; expiresAt: string }) {
  const [busy, setBusy] = useState(false)
  const stop = async () => {
    setBusy(true)
    const res = await fetch('/api/auth/admin/stop-impersonating', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })
    if (!res.ok) {
      setBusy(false)
      return toast('Couldn’t stop impersonating. Sign out to end it.')
    }
    window.location.href = '/admin/users'
  }
  return (
    <div className="imp-bar" role="status">
      <span>
        {by}, you’re signed in as {name} ({email}). Everything you do happens as them. Ends {new Date(expiresAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}.
      </span>
      <button type="button" onClick={stop} disabled={busy}>
        {busy ? 'Stopping…' : 'Stop impersonating'}
      </button>
    </div>
  )
}

/* ------------------------------------------------ new workspace */
function NewWorkspace({ onClose }: { onClose: () => void }) {
  const router = useRouter()
  const [name, setName] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (name.trim().length < 2) return setErr('Give the workspace a name of at least 2 characters.')
    setBusy(true)
    const suffix = Math.random().toString(36).slice(2, 6)
    const { data, error } = await authClient.organization.create({ name: name.trim(), slug: `${slug || 'workspace'}-${suffix}` })
    if (error || !data) {
      setBusy(false)
      return setErr(authMessage(error, 'Couldn’t create the workspace.'))
    }
    await authClient.organization.setActive({ organizationId: data.id })
    toast(`Created ${data.name}`)
    onClose()
    router.push('/dashboard')
    router.refresh()
  }

  return (
    <div className="dialog-scrim" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="dialog" role="dialog" aria-modal="true" aria-labelledby="nw-title" onSubmit={submit} noValidate>
        <h2 id="nw-title">New workspace</h2>
        <p>Workspaces keep media, keys and teammates separate — one per client, brand or team works well.</p>
        <div className="dialog-body">
          <label className="field-d">
            <span>Name</span>
            <input
              className="input"
              value={name}
              autoFocus
              placeholder="e.g. Lumen Pictures"
              onChange={(e) => {
                setName(e.target.value)
                setErr('')
              }}
              aria-invalid={!!err}
            />
            {err ? <small className="is-bad">{err}</small> : <small>You’ll be its owner. You can rename it later.</small>}
          </label>
        </div>
        <div className="dialog-foot">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
            {busy ? 'Creating…' : 'Create workspace'}
          </button>
        </div>
      </form>
    </div>
  )
}
