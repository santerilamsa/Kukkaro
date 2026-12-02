import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { assertDevTarget } from './scripts/dev-data/target.ts'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Ilman omaa .env-tiedostoa devkanta-tila käyttäisi huomaamatta tuotantoa
  if (mode === 'devkanta') assertDevTarget(loadEnv(mode, process.cwd()).VITE_SUPABASE_URL)

  return {
    plugins: [react()],
    // Suhteelliset polut: sama build toimii missä tahansa osoitteessa
    // (oma domain, alikansio kuten /Ostostenseuranta/ tai myöhemmin Capacitor-sovellus).
    // Toimii, koska reititys käyttää #-osoitteita (HashRouter).
    base: './',
  }
})
