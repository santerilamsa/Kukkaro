import { McpServer } from '@modelcontextprotocol/server'
import * as z from 'zod/v4'
import type { AgentStore } from './agentStore'
import type { LoadBankData } from './data'
import { describeError } from './errors'
import type { ReportStore } from './reportStore'
import { haeTapahtumat, OLETUSRAJA } from './tools/haeTapahtumat'
import { kuukausiyhteenveto } from './tools/kuukausiyhteenveto'
import { etsiPoikkeamat } from './tools/etsiPoikkeamat'
import { paivitaKategoria } from './tools/paivitaKategoria'
import { tallennaRaportti, uudetTapahtumat } from './tools/raportointi'
import { toistuvatMaksut } from './tools/toistuvatMaksut'

const paiva = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Päivä muodossa VVVV-KK-PP')

/** Työkalun tulos JSON-tekstinä; virhe palautetaan mallille luettavana eikä kaada palvelinta */
async function respond(run: () => Promise<unknown>) {
  try {
    return { content: [{ type: 'text' as const, text: JSON.stringify(await run()) }] }
  } catch (error) {
    const text = JSON.stringify(describeError(error))
    return { content: [{ type: 'text' as const, text }], isError: true }
  }
}

/** Tiedonhaku annetaan parametrina, jotta palvelinta voi testata ilman tietokantaa */
export type ServerDeps = { load: LoadBankData; store: AgentStore; reports: ReportStore; runId: string; write?: boolean }

/** Oletuksena vain luku: kirjoittavia työkaluja ei rekisteröidä, joten malli ei näe niitä */
export function createServer({ load, store, reports, runId, write = false }: ServerDeps) {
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
    'hae_agentin_ajot',
    {
      description: 'Listaa ajot, joiden tekemiä luokitteluja on yhä voimassa, uusin ensin.',
      annotations: { readOnlyHint: true },
    },
    () => respond(() => store.runs()),
  )

  server.registerTool(
    'hae_toistuvat_maksut',
    {
      description: 'Toistuvat kuukausimaksut (tilaukset, laskut, vuokra) ja niiden summa kuukaudessa.',
      annotations: { readOnlyHint: true },
    },
    () => respond(async () => toistuvatMaksut(await load())),
  )

  server.registerTool(
    'uudet_tapahtumat',
    {
      description:
        'Edellisen viikkoraportin jälkeen tuodut tapahtumat. Jos "uutta" on false, raporttia ei tehdä. ' +
        'Anna "viimeisin_tuonti" työkalulle tallenna_raportti.',
      annotations: { readOnlyHint: true },
    },
    () => respond(async () => uudetTapahtumat(await load(), reports)),
  )

  server.registerTool(
    'etsi_poikkeamat',
    {
      description:
        'Poikkeamat uusissa tapahtumissa: uusi toistuva maksu, hinnanmuutos, mahdollinen tuplaveloitus ja iso kulu.',
      annotations: { readOnlyHint: true },
    },
    () => respond(async () => etsiPoikkeamat(await load(), (await reports.latest())?.raportoituAsti ?? null)),
  )

  server.registerTool(
    'hae_viimeisin_raportti',
    { description: 'Viimeksi tallennettu viikkoraportti, tai null.', annotations: { readOnlyHint: true } },
    () => respond(() => reports.latest()),
  )

  if (write) {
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

    server.registerTool(
      'tallenna_raportti',
      {
        description: 'Tallentaa valmiin viikkoraportin. Sama tiliote voidaan raportoida vain kerran.',
        inputSchema: z.object({
          viimeisin_tuonti: z.string().describe('Kenttä "viimeisin_tuonti" työkalusta uudet_tapahtumat'),
          teksti: z.string().min(1).max(20000).describe('Raportti suomeksi markdown-muodossa'),
        }),
        annotations: { readOnlyHint: false, destructiveHint: false },
      },
      (args) => respond(async () => tallennaRaportti(await load(), reports, args)),
    )
  }

  return server
}
