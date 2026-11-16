import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Suhteelliset polut: sama build toimii missä tahansa osoitteessa
  // (oma domain, alikansio kuten /Ostostenseuranta/ tai myöhemmin Capacitor-sovellus).
  // Toimii, koska reititys käyttää #-osoitteita (HashRouter).
  base: './',
})
