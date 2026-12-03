/*
 * Ostostenseurannan MCP-palvelin (stdio). Claude Code käynnistää tämän .mcp.json-tiedoston mukaan.
 * stdout on varattu protokollalle: lokiviestit vain console.error-kutsulla.
 */

import { fileURLToPath } from 'node:url'
import { serveStdio } from '@modelcontextprotocol/server/stdio'
import { bankDataLoader } from './connect'
import type { LoadBankData } from './data'
import { createServer } from './server'

function loader(): LoadBankData {
  try {
    process.loadEnvFile(fileURLToPath(new URL('../.env.devkanta.local', import.meta.url)))
    return bankDataLoader(process.env)
  } catch (error) {
    // Palvelin käynnistyy silti, jotta syy näkyy työkalun vastauksessa
    console.error(error)
    return () => Promise.reject(error)
  }
}

const load = loader()
serveStdio(() => createServer(load))
