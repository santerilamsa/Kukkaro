import { McpServer } from '@modelcontextprotocol/server'
import * as z from 'zod/v4'
import type { LoadBankData } from './data'
import { haeTapahtumat, OLETUSRAJA } from './tools/haeTapahtumat'

const paiva = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Päivä muodossa VVVV-KK-PP')

/** Työkalun tulos JSON-tekstinä; virhe palautetaan mallille luettavana eikä kaada palvelinta */
async function respond(run: () => Promise<unknown>) {
  try {
    return { content: [{ type: 'text' as const, text: JSON.stringify(await run()) }] }
  } catch (error) {
    const text = error instanceof Error ? error.message : String(error)
    return { content: [{ type: 'text' as const, text }], isError: true }
  }
}

/** Tiedonhaku annetaan parametrina, jotta palvelinta voi testata ilman tietokantaa */
export function createServer(load: LoadBankData) {
  const server = new McpServer({ name: 'ostostenseuranta', version: '0.1.0' })

  server.registerTool(
    'hae_tapahtumat',
    {
      description:
        'Hakee käyttäjän tilitapahtumat uusimmasta alkaen. Summa euroina, negatiivinen = meno. ' +
        'Vastauksen kenttä "summa" on kaikkien löytyneiden summa.',
      inputSchema: z.object({
        alku: paiva.optional().describe('Ensimmäinen maksupäivä, mukaan lukien'),
        loppu: paiva.optional().describe('Viimeinen maksupäivä, mukaan lukien'),
        kategoria: z.string().optional().describe('Menokategorian nimi, esim. "Ruoka"'),
        luokittelematon: z.boolean().optional().describe('true = vain tapahtumat ilman kategoriaa'),
        raja: z.number().int().min(1).max(500).optional().describe(`Näytettävien enimmäismäärä, oletus ${OLETUSRAJA}`),
      }),
      annotations: { readOnlyHint: true },
    },
    (args) => respond(async () => haeTapahtumat(await load(), args)),
  )

  return server
}
