import { describe, expect, it } from 'vitest'
import { PRODUCTION_REF } from '../scripts/dev-data/target'
import { chooseSettings } from './settings'

const dev = { VITE_SUPABASE_URL: 'https://abcdefgh.supabase.co', VITE_SUPABASE_ANON_KEY: 'sb_publishable_dev', DEV_EMAIL: 'dev@example.test', DEV_PASSWORD: 'dev-testi' }
const production = {
  SALLI_TUOTANTO: 'kylla',
  VITE_SUPABASE_URL: `https://${PRODUCTION_REF}.supabase.co`,
  VITE_SUPABASE_ANON_KEY: 'sb_publishable_prod',
  TUOTANTO_EMAIL: 'oma@example.test',
  TUOTANTO_PASSWORD: 'oma-testi',
}
const jwt = (role: string) => `x.${Buffer.from(JSON.stringify({ role })).toString('base64url')}.y`

describe('chooseSettings', () => {
  it('käyttää kehityskantaa, kun tuotantotiedostoa ei ole', () => {
    expect(chooseSettings(null, dev)).toMatchObject({ target: 'devkanta', email: 'dev@example.test' })
  })

  it('pysyy kehityskannassa ilman nimenomaista lupaa', () => {
    expect(chooseSettings({ ...production, SALLI_TUOTANTO: 'ei' }, dev).target).toBe('devkanta')
    expect(chooseSettings({ ...production, SALLI_TUOTANTO: undefined }, dev).target).toBe('devkanta')
  })

  it('käyttää tuotantoa, kun se on sallittu', () => {
    expect(chooseSettings(production, dev)).toMatchObject({ target: 'tuotanto', email: 'oma@example.test' })
  })

  it('ei vaihda hiljaa kehityskantaan, jos tuotantoasetukset ovat vialliset', () => {
    expect(() => chooseSettings({ ...production, TUOTANTO_PASSWORD: '' }, dev)).toThrow('TUOTANTO_PASSWORD')
    expect(() => chooseSettings({ ...production, VITE_SUPABASE_URL: dev.VITE_SUPABASE_URL }, dev)).toThrow('ei ole tuotantokanta')
  })

  it('ei päästä tuotantoa sisään kehityskannan tiedostosta', () => {
    expect(() => chooseSettings(null, { ...dev, VITE_SUPABASE_URL: production.VITE_SUPABASE_URL })).toThrow('tuotanto')
  })

  it('sallii kirjoituksen vain käytössä olevan kannan nimenomaisella luvalla', () => {
    expect(chooseSettings(null, dev).write).toBe(false)
    expect(chooseSettings(null, { ...dev, MCP_KIRJOITUS: 'true' }).write).toBe(false)
    expect(chooseSettings(null, { ...dev, MCP_KIRJOITUS: 'kylla' }).write).toBe(true)
    expect(chooseSettings(production, { ...dev, MCP_KIRJOITUS: 'kylla' }).write).toBe(false)
  })

  it('käyttää lukutilassa lukijatiliä, eikä omaa salasanaa tarvita', () => {
    const reader = { ...dev, DEV_EMAIL: undefined, DEV_PASSWORD: undefined, LUKIJA_EMAIL: 'lukija@example.test', LUKIJA_PASSWORD: 'lukija-testi' }
    expect(chooseSettings(null, reader)).toMatchObject({ email: 'lukija@example.test', reader: true, write: false })
  })

  it('käyttää kirjoitustilassa omaa tiliä', () => {
    const env = { ...dev, MCP_KIRJOITUS: 'kylla', LUKIJA_EMAIL: 'lukija@example.test', LUKIJA_PASSWORD: 'lukija-testi' }
    expect(chooseSettings(null, env)).toMatchObject({ email: 'dev@example.test', reader: false })
  })

  it('ei palaa hiljaa omalle tilille, jos lukijan asetus on puolikas', () => {
    expect(() => chooseSettings(null, { ...dev, LUKIJA_EMAIL: 'lukija@example.test' })).toThrow('LUKIJA_PASSWORD')
  })

  it('torjuu salaisen avaimen', () => {
    for (const key of ['sb_secret_abc', jwt('service_role')]) {
      expect(() => chooseSettings({ ...production, VITE_SUPABASE_ANON_KEY: key }, dev)).toThrow('salainen avain')
    }
    expect(chooseSettings({ ...production, VITE_SUPABASE_ANON_KEY: jwt('anon') }, dev).target).toBe('tuotanto')
  })
})
