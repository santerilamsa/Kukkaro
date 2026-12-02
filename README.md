# Ostostenseuranta

Sovellus kuittien ja ostosten seurantaan: kuukauden menot, säästöt, tuoteryhmät,
kaupat ja hintakehitys. Kuitin voi lukea kuvasta tai kirjata käsin.

https://ostostenseuranta.vercel.app/

## Teknologiapino

- **Käyttöliittymä:** React 19, TypeScript, React Router
- **Build:** Vite
- **Tietokanta ja kirjautuminen:** Supabase (PostgreSQL, Auth, rivitason suojaus)
- **Kuitin tekstintunnistus:** Tesseract.js (toimii selaimessa)
- **Lint ja CI:** Oxlint, GitHub Actions
- **Julkaisu:** Vercel

## Käynnistys

Tarvitset Node.js 22:n (vähintään 22.12) ja Supabase-projektin.

1. Asenna riippuvuudet:

   ```bash
   npm install
   ```

2. Aja Supabasen SQL Editorissa kansion `supabase/migrations/` tiedostot
   vanhimmasta uusimpaan.

3. Kopioi `.env.example` tiedostoksi `.env` ja täytä Supabase-projektin tiedot
   (Project Settings → API):

   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=xxxx
   ```

4. Käynnistä kehityspalvelin ja avaa näytetty osoite (oletus http://localhost:5173):

   ```bash
   npm run dev
   ```
