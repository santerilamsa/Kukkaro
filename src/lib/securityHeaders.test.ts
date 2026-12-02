import { describe, expect, it } from 'vitest'
import html from '../../index.html?raw'
import vercel from '../../vercel.json?raw'

type Config = { headers: { headers: { key: string; value: string }[] }[] }

const csp = (JSON.parse(vercel) as Config).headers[0].headers.find((h) => h.key === 'Content-Security-Policy')!.value

describe('turvaotsakkeet', () => {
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
