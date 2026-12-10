# Ostostenseuranta

Sovellus, joka näyttää mihin rahat menevät. Kuitit luetaan kuvasta ja S-Pankin tiliotteet
PDF:stä, ja tekoälyagentit tekevät tiliotteesta viikkoraportin.

**Kokeile:** https://ostostenseuranta.vercel.app

<p>
  <img src="docs/kuvat/etusivu.png" alt="Etusivu: kuukauden menot, säästöt ja budjetti" width="260">
  <img src="docs/kuvat/tilimenot.png" alt="Tilimenot: menot kategorioittain" width="260">
  <img src="docs/kuvat/viikkoraportti.png" alt="Viikkoraportti" width="260">
</p>

Kuvien tiedot ovat keksittyjä.

## Ominaisuudet

- Kuitin lukeminen kuvasta tai kirjaus käsin
- Menot, säästöt, budjetti ja hintaseuranta
- Tiliotteen tuonti, luokittelu ja toistuvien maksujen tunnistus
- Viikkoraportti: kolme agenttia (luokittelu, poikkeamat, raportti) oman MCP-palvelimen kautta

## Teknologiapino

| Osa | Teknologia |
|---|---|
| Käyttöliittymä | React 19, TypeScript |
| Kehitys ja build | Vite |
| Kirjautuminen | Supabase Auth |
| Tietokanta | Supabase (PostgreSQL, rivitason suojaus) |
| Kuitin ja tiliotteen luku | Tesseract.js, PDF.js |
| Agentit | oma MCP-palvelin, Claude Code |
| Testit | Vitest, Playwright |
| CI ja julkaisu | GitHub Actions, Vercel |

## Käynnistys

Tarvitset Node.js 22.18:n tai uudemman ja Supabase-projektin, johon on ajettu
`supabase/migrations/`-kansion tiedostot. Luo tiedosto `.env`, lisää siihen
`VITE_SUPABASE_URL` ja `VITE_SUPABASE_ANON_KEY` ja aja:

```powershell
npm install
```

```powershell
npm run dev
```
