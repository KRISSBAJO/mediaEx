import ThemeSelect from '@/components/ThemeSelect'
import Link from 'next/link'
import Logo from '@/components/Logo'
import './access.css'

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="filetub-access">
      <header className="access-masthead">
            <ThemeSelect />
        <Link href="/" aria-label="FileTub home"><Logo size={27} /></Link>
      </header>
      <main className="access-form">{children}</main>
      <footer className="access-footer">
        <span>c {new Date().getFullYear()} FileTub</span>
        <Link href="/terms">Terms</Link>
        <Link href="/privacy">Privacy</Link>
      </footer>
    </div>
  )
}
