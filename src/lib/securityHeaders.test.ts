import { describe, expect, it } from 'vitest'
import html from '../../index.html?raw'
import tesseract from '../../node_modules/tesseract.js/package.json?raw'
import vercel from '../../vercel.json?raw'

type Config = { headers: { headers: { key: string; value: string }[] }[] }

const csp = (JSON.parse(vercel) as Config).headers[0].headers.find((h) => h.key === 'Content-Security-Policy')!.value

const directive = (name: string) =>
  csp
    .split(';')
    .map((d) => d.trim().split(/\s+/))
    .find(([n]) => n === name)!
    .slice(1)

describe('turvaotsakkeet', () => {
  // Koko CDN:n salliminen päästäisi sivulle minkä tahansa siellä julkaistun skriptin
  it('ei salli koko jsDelivr-palvelinta, vaan vain Tesseractin tarvitsemat polut', () => {
    for (const name of ['script-src', 'connect-src']) {
      const sources = directive(name)
      expect(sources, name).not.toContain('https://cdn.jsdelivr.net')
      expect(sources.filter((s) => s.startsWith('https://cdn.jsdelivr.net')).every((s) => s.length > 30), name).toBe(true)
    }
  })

  // Tesseract hakee osoitteet omasta versionumerostaan; jos paketti päivittyy, tämä testi muistuttaa päivittämään CSP:n
  it('sallii Tesseractin nykyisen version tiedostot', () => {
    const { version, dependencies } = JSON.parse(tesseract) as { version: string; dependencies: Record<string, string> }
    const worker = `https://cdn.jsdelivr.net/npm/tesseract.js@v${version}/dist/worker.min.js`
    const core = `https://cdn.jsdelivr.net/npm/tesseract.js-core@v${dependencies['tesseract.js-core'].substring(1)}/`
    expect(directive('script-src')).toEqual(expect.arrayContaining([worker, core]))
    expect(directive('connect-src')).toContain('https://cdn.jsdelivr.net/npm/@tesseract.js-data/fin/')
  })

  // Jos index.html:n skriptiä muutetaan, vercel.json:n tiiviste pitää päivittää, tai selain estää skriptin
  it('sallii index.html:n omat skriptit niiden tiivisteellä', async () => {
    const scripts = [...html.replace(/\r\n/g, '\n').matchAll(/<script>([\s\S]*?)<\/script>/g)]
    expect(scripts.length).toBeGreaterThan(0)
    for (const [, code] of scripts) {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code))
      expect(csp).toContain(`'sha256-${btoa(String.fromCharCode(...new Uint8Array(digest)))}'`)
    }
  })
})
