import { Client, InMemoryTransport } from '@modelcontextprotocol/client'
import { describe, expect, it, vi } from 'vitest'
import type { LoadBankData } from './data'
import { ToolError } from './errors'
import { createServer } from './server'
import { memoryMealPlans, memoryReports, memoryStore, shoppingData, testData } from './testData'

const RUN = '11111111-1111-4111-8111-111111111111'

async function connect({ load, write = true }: { load?: LoadBankData; write?: boolean } = {}) {
  const data = testData()
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
  const client = new Client({ name: 'testi', version: '1.0.0' })
  const deps = { load: load ?? (async () => data), loadShopping: async () => shoppingData(), plans: memoryMealPlans(), store: memoryStore(data), reports: memoryReports(), runId: RUN, write }
  await createServer(deps).connect(serverTransport)
  await client.connect(clientTransport)
  return client
}

const text = (result: { content?: unknown }) => (result.content as { text: string }[])[0].text

describe('MCP-palvelin', () => {
  it('merkitsee hae_tapahtumat-työkalun vain lukevaksi', async () => {
    const { tools } = await (await connect()).listTools()
    const tool = tools.find((t) => t.name === 'hae_tapahtumat')
    expect(tool?.annotations?.readOnlyHint).toBe(true)
  })

  it('tarjoaa lukutilassa vain lukevat työkalut', async () => {
    const client = await connect({ write: false })
    const { tools } = await client.listTools()
    expect(tools.map((t) => t.name).sort()).toEqual([
      'arvioi_kauppalista',
      'etsi_poikkeamat',
      'hae_agentin_ajot',
      'hae_budjetti',
      'hae_ostohistoria',
      'hae_tapahtumat',
      'hae_toistuvat_maksut',
      'hae_viimeisin_raportti',
      'kuukausiyhteenveto',
      'tallenna_ateriasuunnitelma',
      'uudet_tapahtumat',
    ])
    // Luonnoksen tallennus on ainoa poikkeus, ja tietokanta rajaa sen luonnoksiin
    const writing = tools.filter((t) => !t.annotations?.readOnlyHint).map((t) => t.name)
    expect(writing).toEqual(['tallenna_ateriasuunnitelma'])
  })

  it('ei suorita kirjoittavaa työkalua lukutilassa', async () => {
    const client = await connect({ write: false })
    const args = { tapahtuma_id: '2', kategoria: 'Ruoka' }
    const rejected = await client.callTool({ name: 'paivita_kategoria', arguments: args }).then(
      (result) => result.isError === true,
      () => true,
    )
    expect(rejected).toBe(true)
    const result = await client.callTool({ name: 'hae_tapahtumat', arguments: { luokittelematon: true } })
    expect(JSON.parse(text(result)).loytyi).toBe(1)
  })

  it('palauttaa tapahtumat JSON-tekstinä', async () => {
    const client = await connect()
    const result = await client.callTool({ name: 'hae_tapahtumat', arguments: { luokittelematon: true } })
    expect(JSON.parse(text(result))).toMatchObject({ loytyi: 1, summa: -20.1 })
  })

  it('palauttaa ostohistorian ja budjetin', async () => {
    const client = await connect({ write: false })
    const history = await client.callTool({ name: 'hae_ostohistoria', arguments: { ryhma: 'Kala' } })
    expect(JSON.parse(text(history))).toMatchObject({ loytyi: 1, tuotteet: [{ nimi: 'Lohifilee' }] })
    const budget = await client.callTool({ name: 'hae_budjetti', arguments: {} })
    expect(JSON.parse(text(budget))).toMatchObject({ budjetti: 300 })
  })

  it('palauttaa uusimman kuukauden yhteenvedon ilman parametreja', async () => {
    const client = await connect()
    const result = await client.callTool({ name: 'kuukausiyhteenveto', arguments: {} })
    expect(JSON.parse(text(result))).toMatchObject({ kuukausi: '2026-11', menot: 50.3, tulot: 0 })
  })

  it('hylkää väärän muotoisen kuukauden', async () => {
    const client = await connect()
    const result = await client.callTool({ name: 'kuukausiyhteenveto', arguments: { kuukausi: 'marraskuu' } })
    expect(result.isError).toBe(true)
  })

  it('luokittelee, listaa ajon ja peruu sen', async () => {
    const client = await connect()
    const call = async (name: string, args: Record<string, unknown> = {}) =>
      JSON.parse(text(await client.callTool({ name, arguments: args })))

    await call('paivita_kategoria', { tapahtuma_id: '2', kategoria: 'Ruoka' })
    expect((await call('hae_tapahtumat', { luokittelematon: true })).loytyi).toBe(0)
    expect(await call('hae_agentin_ajot')).toMatchObject({ ajot: [{ ajo_id: RUN, muutoksia: 1 }] })
    expect(await call('peru_ajon_muutokset', { ajo_id: RUN })).toEqual({ ajo_id: RUN, peruttu: 1 })
    expect((await call('hae_tapahtumat', { luokittelematon: true })).loytyi).toBe(1)
  })

  it('tekee raporttiketjun: uudet, tallennus ja haku', async () => {
    const client = await connect()
    const call = async (name: string, args: Record<string, unknown> = {}) =>
      JSON.parse(text(await client.callTool({ name, arguments: args })))

    const fresh = await call('uudet_tapahtumat')
    await call('tallenna_raportti', { viimeisin_tuonti: fresh.viimeisin_tuonti, teksti: '# Viikko' })
    expect(await call('hae_viimeisin_raportti')).toMatchObject({ teksti: '# Viikko', uusia: 3 })
    expect(await call('etsi_poikkeamat')).toEqual({ uusiaTapahtumia: 0, poikkeamat: [] })
    expect((await call('hae_toistuvat_maksut')).maksut).toEqual([])
  })

  it('hylkää väärän muotoisen päivän', async () => {
    const client = await connect()
    const result = await client.callTool({ name: 'hae_tapahtumat', arguments: { alku: '1.11.2026' } })
    expect(result.isError).toBe(true)
  })

  it('hylkää mahdottoman päivän', async () => {
    const client = await connect()
    const result = await client.callTool({ name: 'hae_tapahtumat', arguments: { alku: '2026-02-31' } })
    expect(result.isError).toBe(true)
  })

  it('hylkää tuntemattoman parametrin myös parametrittomassa työkalussa', async () => {
    const client = await connect()
    for (const name of ['hae_tapahtumat', 'hae_toistuvat_maksut']) {
      const result = await client.callTool({ name, arguments: { kategorai: 'Ruoka' } })
      expect(result.isError).toBe(true)
    }
  })

  const fail = async (error: Error) => {
    const client = await connect({ load: () => Promise.reject(error) })
    const result = await client.callTool({ name: 'hae_tapahtumat', arguments: {} })
    expect(result.isError).toBe(true)
    return JSON.parse(text(result))
  }

  it('ei näytä mallille tietokannan virhetekstiä, vaan kirjaa sen lokiin', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const error = new Error('permission denied for table bank_transactions')
    const answer = await fail(error)
    expect(answer).toMatchObject({ virhe: 'tietokanta', viesti: 'Tietokantahaku epäonnistui.' })
    expect(JSON.stringify(answer)).not.toContain('bank_transactions')
    expect(log).toHaveBeenCalledWith(error)
    log.mockRestore()
  })

  it('kertoo oman virheen luokan, viestin ja ohjeen', async () => {
    const answer = await fail(new ToolError('kirjautuminen', 'Kirjautuminen epäonnistui.'))
    expect(answer).toMatchObject({ virhe: 'kirjautuminen', viesti: 'Kirjautuminen epäonnistui.' })
    expect(answer.ohje).toContain('salasana')
  })

  it('merkitsee työkalun syötevirheen syötteen virheeksi', async () => {
    const client = await connect()
    const result = await client.callTool({ name: 'hae_tapahtumat', arguments: { kategoria: 'Olematon' } })
    const answer = JSON.parse(text(result))
    expect(answer.virhe).toBe('syote')
    expect(answer.viesti).toContain('Vaihtoehdot')
  })
})
