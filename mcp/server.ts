import { McpServer } from '@modelcontextprotocol/server'
import * as z from 'zod/v4'
import type { AgentStore } from './agentStore'
import type { LoadBankData } from './data'
import { haeTapahtumat, OLETUSRAJA } from './tools/haeTapahtumat'
import { kuukausiyhteenveto } from './tools/kuukausiyhteenveto'
import { paivitaKategoria } from './tools/paivitaKategoria'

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
export function createServer(load: LoadBankData, store: AgentStore, runId: string) {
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

  server.registerTool(
    'kuukausiyhteenveto',
    {
      description:
        'Yhden kuukauden menot ja tulot euroina sekä menot kategorioittain, suurin ensin. ' +
        'Kenttä "luokittelemattomia" on ilman kategoriaa olevien tapahtumien määrä. ' +
        'Käytä tätä, kun kysytään mihin raha meni; yksittäiset tapahtumat saa työkalulla hae_tapahtumat.',
      inputSchema: z.object({
        kuukausi: z
          .string()
          .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Kuukausi muodossa VVVV-KK')
          .optional()
          .describe('Esim. "2026-11". Oletus: uusin kuukausi, jolta on tapahtumia'),
      }),
      annotations: { readOnlyHint: true },
    },
    (args) => respond(async () => kuukausiyhteenveto(await load(), args)),
  )

  server.registerTool(
    'paivita_kategoria',
    {
      description:
        'Asettaa kategorian YHDELLE luokittelemattomalle tapahtumalle. Käytä vain, kun olet varma. ' +
        'Jo luokiteltuja ei voi muuttaa. Muutos merkitään agentin tekemäksi ja sen voi perua.',
      inputSchema: z.object({
        tapahtuma_id: z.string().describe('Tapahtuman id työkalusta hae_tapahtumat'),
        kategoria: z.string().describe('Olemassa olevan menokategorian nimi'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    (args) => respond(async () => paivitaKategoria(await load(), store, runId, args)),
  )

  server.registerTool(
    'hae_agentin_ajot',
    {
      description: 'Listaa ajot, joiden tekemiä luokitteluja on yhä voimassa, uusin ensin.',
      annotations: { readOnlyHint: true },
    },
    () => respond(() => store.runs()),
  )

  server.registerTool(
    'peru_ajon_muutokset',
    {
      description:
        'Peruu yhden ajon tekemät luokittelut. Käytä vain käyttäjän nimenomaisesta pyynnöstä. ' +
        'Käyttäjän myöhemmin korjaamiin tapahtumiin ei kosketa.',
      inputSchema: z.object({ ajo_id: z.uuid().describe('Ajon tunniste työkalusta hae_agentin_ajot') }),
      annotations: { readOnlyHint: false, destructiveHint: true },
    },
    ({ ajo_id }) => respond(async () => ({ ajo_id, peruttu: await store.revert(ajo_id) })),
  )

  return server
}
