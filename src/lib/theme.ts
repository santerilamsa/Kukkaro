import { useEffect, useState } from 'react'

/** Käyttäjän valinta. "system" seuraa puhelimen/koneen asetusta. */
export type ThemePref = 'dark' | 'light' | 'system'

const KEY = 'teema'
// Puhelimen yläpalkin väri teeman mukaan (sama kuin --bg)
const BAR_COLOR = { dark: '#12141b', light: '#f3f4f7' } as const

export function readThemePref(): ThemePref {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'system' || v === 'dark' ? v : 'dark'
  } catch {
    return 'dark'
  }
}

const systemPrefersLight = () => window.matchMedia('(prefers-color-scheme: light)').matches

/** Asettaa teeman sivulle. Sama logiikka on index.html:ssä ennen sivun piirtoa. */
export function applyTheme(pref: ThemePref) {
  const theme = pref === 'system' ? (systemPrefersLight() ? 'light' : 'dark') : pref
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR_COLOR[theme])
}

/**
 * Kutsutaan kerran sovelluksen käynnistyessä. "Laitteen mukaan" vaihtaa teeman
 * heti, kun puhelin siirtyy illalla tummaan tilaan, millä sivulla tahansa.
 */
export function initTheme() {
  applyTheme(readThemePref())
  window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => {
    if (readThemePref() === 'system') applyTheme('system')
  })
}

/** Teeman valinta Asetuksiin: tallentuu tälle laitteelle. */
export function useTheme(): [ThemePref, (p: ThemePref) => void] {
  const [pref, setPref] = useState<ThemePref>(readThemePref)

  useEffect(() => applyTheme(pref), [pref])

  const change = (p: ThemePref) => {
    try {
      localStorage.setItem(KEY, p)
    } catch {
      // Yksityinen selaustila tms.: teema toimii silti tämän käynnin ajan
    }
    setPref(p)
  }
  return [pref, change]
}
