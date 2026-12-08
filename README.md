# Ostostenseuranta

Verkkosovellus menojen seurantaan. Kuitit luetaan kuvasta ja S-Pankin tiliotteet PDF:stä, ja
tekoälyagentit tekevät tiliotteesta viikkoraportin oman MCP-palvelimen kautta.

**Kokeile:** https://ostostenseuranta.vercel.app

## Ominaisuudet

- Kuitin tekstintunnistus selaimessa tai käsin kirjaus
- Kuukauden menot, säästöt, budjetti, kaupat ja hintaseuranta
- Tiliotteen tuonti, automaattinen luokittelu ja omat säännöt
- Toistuvien maksujen ja hinnanmuutosten tunnistus
- Asennettavissa puhelimeen (PWA), tietojen vienti Exceliin ja CSV:hen

## Tekniikka

React 19, TypeScript, Vite, Supabase (PostgreSQL ja rivitason suojaus), Tesseract.js, PDF.js,
MCP TypeScript SDK ja Claude Code. Testit Vitestillä ja Playwrightilla, CI GitHub Actionsissa,
julkaisu Vercelissä.

## Viikkoraportin agentit

```mermaid
flowchart LR
  A["Luokittelija"] --> B["Poikkeamien etsijä"] --> C["Raportoija"]
  A & B & C <--> M["Oma MCP-palvelin"] <--> D[("Supabase")]
```

- Summat ja poikkeamat laskee testattu koodi. Malli luokittelee, arvioi ja kirjoittaa.
- Palvelin valvoo, mitä agentti saa muuttaa. Poistotyökalua ei ole, ja luokittelun voi perua.
- Keksityllä testidatalla kolmessa ajossa 24/24 luokiteltiin oikein ja 4/4 poikkeamaa löytyi.
  Aineisto on pieni, eikä tulos kerro, miten käy oikealla tiliotteella
  ([arviointi](docs/arviointi.md)).

## Käynnistys

Tarvitset Node.js 22.18:n tai uudemman ja Supabase-projektin, johon on ajettu
`supabase/migrations/`-kansion tiedostot järjestyksessä.

```powershell
npm install
```

```powershell
Copy-Item .env.example .env
```

Täytä tiedostoon `.env` projektin osoite ja julkinen anon-avain.

```powershell
npm run dev
```

Testit: `npm test` ja `npm run test:e2e`. E2E-testit kirjoittavat tietokantaan, joten käytä
kehitysprojektia (`npm run dev:devkanta` ennen testejä) ja testikäyttäjää
(`E2E_EMAIL`, `E2E_PASSWORD`).

## Lisää

- [Käyttöohje](docs/kayttoohje.md)
- [MCP-palvelimen ja agenttien suunnitelma](docs/mcp-suunnitelma.md)
