import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import {
  BarChart3,
  CalendarDays,
  CirclePlus,
  FileUp,
  Landmark,
  LayoutGrid,
  LogOut,
  Menu,
  UtensilsCrossed,
  Newspaper,
  PiggyBank,
  ReceiptText,
  ScanLine,
  Settings,
  Store,
  TrendingUp,
  X,
  type LucideIcon,
} from 'lucide-react'
import { signOut } from '../auth/useAuth'

type NavItem = { to: string; label: string; icon: LucideIcon }
type NavSection = { title: string; items: NavItem[] }

const navSections: NavSection[] = [
  {
    title: 'Päävalikko',
    items: [{ to: '/', label: 'Etusivu', icon: LayoutGrid }],
  },
  {
    title: 'Kirjaa',
    items: [
      { to: '/lisaa', label: 'Lisää kuitti', icon: ScanLine },
      { to: '/lisaa-yksi', label: 'Yksittäinen ostos', icon: CirclePlus },
    ],
  },
  {
    title: 'Selaa',
    items: [
      { to: '/kuitit', label: 'Kaikki ostokset', icon: ReceiptText },
      { to: '/kaupat', label: 'Kaupat', icon: Store },
      { to: '/hinnat', label: 'Hintaseuranta', icon: TrendingUp },
    ],
  },
  {
    title: 'Tilastot',
    items: [
      { to: '/kuukaudet', label: 'Kuukausiyhteenveto', icon: CalendarDays },
      { to: '/saastot', label: 'Säästöt', icon: PiggyBank },
      { to: '/tuoteryhmat', label: 'Tuoteryhmät', icon: BarChart3 },
    ],
  },
  {
    title: 'Suunnittele',
    items: [{ to: '/ateriat', label: 'Ateriat', icon: UtensilsCrossed }],
  },
  {
    title: 'Tiliote',
    items: [
      { to: '/tiliote', label: 'Tilimenot', icon: Landmark },
      { to: '/tiliote/tuonti', label: 'Tuo tiliote', icon: FileUp },
      { to: '/raportit', label: 'Viikkoraportit', icon: Newspaper },
    ],
  },
  {
    title: 'Käyttäjä',
    items: [{ to: '/asetukset', label: 'Asetukset', icon: Settings }],
  },
]

const APP_VERSION = 'v0.1'

// Seuraa, onko laite verkossa (näytetään valikon alalaidassa)
function subscribeOnline(callback: () => void) {
  window.addEventListener('online', callback)
  window.addEventListener('offline', callback)
  return () => {
    window.removeEventListener('online', callback)
    window.removeEventListener('offline', callback)
  }
}
const useOnline = () => useSyncExternalStore(subscribeOnline, () => navigator.onLine)

export default function Layout() {
  const [open, setOpen] = useState(false)
  const navRef = useRef<HTMLElement>(null)
  const location = useLocation()
  const online = useOnline()

  // Sulje valikko Esc-näppäimellä
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  // Tarkka osuma ensin, jotta alasivu (/tiliote/tuonti) ei saa yläsivun nimeä
  const items = navSections.flatMap((s) => s.items)
  const current =
    (
      items.find((i) => i.to === location.pathname) ??
      items.find((i) => i.to !== '/' && location.pathname.startsWith(`${i.to}/`))
    )?.label ?? ''

  return (
    <div className="shell">
      {/* Yläpalkki näkyy vain kapealla näytöllä */}
      <header className="topbar">
        <button
          type="button"
          className="icon-btn"
          aria-label="Avaa valikko"
          aria-expanded={open}
          aria-controls="sidebar"
          onClick={() => {
            // Valikko avautuu aina alusta, ettei ylin otsikko jää puoliksi piiloon
            navRef.current?.scrollTo(0, 0)
            setOpen(true)
          }}
        >
          <Menu size={22} />
        </button>
        <span className="topbar-title">{current || 'Kukkaro'}</span>
      </header>

      <div
        className={`backdrop ${open ? 'is-open' : ''}`}
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />

      <aside id="sidebar" className={`sidebar ${open ? 'is-open' : ''}`}>
        <div className="brand">
          <div className="brand-logo" aria-hidden="true">
            <ReceiptText size={22} />
          </div>
          <div>
            <div className="brand-name">Kukkaro</div>
            <div className="brand-sub">Kuitit, menot ja säästöt</div>
          </div>
          <button
            type="button"
            className="icon-btn sidebar-close"
            aria-label="Sulje valikko"
            onClick={() => setOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        <nav ref={navRef} className="sidebar-nav" aria-label="Päävalikko">
          {navSections.map((section) => (
            <div key={section.title} className="nav-section">
              <div className="nav-section-title">{section.title}</div>
              <ul>
                {section.items.map(({ to, label, icon: Icon }) => (
                  <li key={to}>
                    <NavLink to={to} end={to === '/' || to === '/tiliote'} className="nav-item" onClick={() => setOpen(false)}>
                      <Icon size={19} strokeWidth={1.75} />
                      <span>{label}</span>
                    </NavLink>
                  </li>
                ))}
                {section.title === 'Käyttäjä' && (
                  <li>
                    <button type="button" className="nav-item" onClick={signOut}>
                      <LogOut size={19} strokeWidth={1.75} />
                      <span>Kirjaudu ulos</span>
                    </button>
                  </li>
                )}
              </ul>
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <span>{APP_VERSION}</span>
          <span className={`sync ${online ? '' : 'is-offline'}`}>
            <span className="sync-dot" />
            {online ? 'Synkronoitu' : 'Ei yhteyttä'}
          </span>
        </div>
      </aside>

      <main className="content">
        <Outlet />
      </main>
    </div>
  )
}
