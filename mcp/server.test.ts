import { Client, InMemoryTransport } from '@modelcontextprotocol/client'
import { describe, expect, it } from 'vitest'
import type { LoadBankData } from './data'
import { createServer } from './server'
import { testData } from './testData'

async function connect(load: LoadBankData = async () => testData()) {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
  const client = new Client({ name: 'testi', version: '1.0.0' })
  await createServer(load).connect(serverTransport)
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

  it('palauttaa tapahtumat JSON-tekstinä', async () => {
    const client = await connect()
    const result = await client.callTool({ name: 'hae_tapahtumat', arguments: { luokittelematon: true } })
    expect(JSON.parse(text(result))).toMatchObject({ loytyi: 1, summa: -20.1 })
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

  it('hylkää väärän muotoisen päivän', async () => {
    const client = await connect()
    const result = await client.callTool({ name: 'hae_tapahtumat', arguments: { alku: '1.11.2026' } })
    expect(result.isError).toBe(true)
  })

  it('kertoo tiedonhaun virheen vastauksessa', async () => {
    const client = await connect(() => Promise.reject(new Error('Kirjautuminen epäonnistui')))
    const result = await client.callTool({ name: 'hae_tapahtumat', arguments: {} })
    expect(result.isError).toBe(true)
    expect(text(result)).toContain('Kirjautuminen')
  })
})
