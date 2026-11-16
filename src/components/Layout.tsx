import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'

const links = [
  { to: '/', label: 'Yhteenveto' },
  { to: '/kuitit', label: 'Kuitit' },
  { to: '/lisaa', label: 'Lisää kuitti' },
  { to: '/asetukset', label: 'Asetukset' },
]

export default function Layout() {
  const [open, setOpen] = useState(false)
  const location = useLocation()

  // Sulje valikko Esc-näppäimellä
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const current = links.find((l) => l.to === location.pathname)?.label ?? ''

  return (
    <div className="layout">
      <header className="topbar">
        <button
          type="button"
          className="hamburger"
          aria-label={open ? 'Sulje valikko' : 'Avaa valikko'}
          aria-expanded={open}
          aria-controls="main-menu"
          onClick={() => setOpen((o) => !o)}
        >
          <span />
          <span />
          <span />
        </button>
        <span className="topbar-title">{current || 'Ostostenseuranta'}</span>
      </header>

      <div
        className={`backdrop ${open ? 'is-open' : ''}`}
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />

      <nav id="main-menu" className={`drawer ${open ? 'is-open' : ''}`} aria-label="Päävalikko">
        <div className="drawer-title">Ostostenseuranta</div>
        <ul>
          {links.map((l) => (
            <li key={l.to}>
              <NavLink to={l.to} end onClick={() => setOpen(false)}>
                {l.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <main className="content">
        <Outlet />
      </main>
    </div>
  )
}
