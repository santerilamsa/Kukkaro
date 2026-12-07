# Ostostenseuranta

Sovellus kuittien ja ostosten seurantaan: kuukauden menot, säästöt, tuoteryhmät,
kaupat ja hintakehitys. Kuitin voi lukea kuvasta tai kirjata käsin. Tiliotteelta näkee,
mihin koko kuukauden rahat kuluivat, ja tekoälyagentit tekevät tiliotteesta viikkoraportin
oman MCP-palvelimen kautta.

https://ostostenseuranta.vercel.app/

- [Näin se toimii](#näin-se-toimii)
- [Viikkoraportti: MCP-palvelin ja agentit](#viikkoraportti-mcp-palvelin-ja-agentit)
- [Käyttöohje](#käyttöohje)
- [Kehittäminen](#kehittäminen)

## Näin se toimii

```mermaid
flowchart TB
  subgraph selain["Selain (React)"]
    kuva["Kuitin kuva"] --> ocr["Tekstintunnistus<br/>Tesseract.js"]
    pdf["Tiliote (PDF)"] --> jasennin["Jäsennin ja luokittelusäännöt<br/>PDF.js"]
    sivut["Tilastot, Tilimenot<br/>ja Viikkoraportit"]
  end

  db[("Supabase<br/>PostgreSQL + rivitason suojaus")]

  ocr -->|tarkistetut ostokset| db
  jasennin -->|tapahtumat| db
  db --> sivut

  subgraph agentit["Claude Code omalla koneella"]
    ork["Skill: viikkoraportti"] --> luok["Vaihe 1: Luokittelija"]
    ork --> poik["Vaihe 2: Poikkeamien etsijä"]
    ork --> rap["Vaihe 3: Raportoija"]
  end

  mcp["Oma MCP-palvelin<br/>mcp/"]

  luok <--> mcp
  poik <--> mcp
  rap <--> mcp
  mcp <-->|kirjautuu tavallisena käyttäjänä| db
```

Kuvat ja PDF-tiedostot luetaan selaimessa, eikä niitä lähetetä minnekään. Tietokantaan
tallennetaan vain luetut ostokset ja tilitapahtumat.

## Viikkoraportti: MCP-palvelin ja agentit

Kun Claude Codessa pyytää **"tee viikkoraportti"**, kolme agenttia ajetaan järjestyksessä.
Kullakin on käytössään vain omat työkalunsa.

| Agentti | Tehtävä | Saa muuttaa |
|---|---|---|
| Luokittelija | antaa kategorian luokittelemattomille, joista on varma | vain luokittelemattomia tapahtumia |
| Poikkeamien etsijä | arvioi uudet tilaukset, hinnanmuutokset, tuplaveloitukset ja isot kulut | ei mitään |
| Raportoija | kirjoittaa raportin edellisen jälkeen tuoduista tapahtumista | tallentaa raportin |

Valmis raportti näkyy sovelluksessa kohdassa **Tiliote → Viikkoraportit**.

### Rajaukset

- **Laskenta on koodissa, ei mallissa.** Summat, toistuvat maksut ja poikkeamat laskee testattu
  koodi, jota sekä sovellus että MCP-palvelin käyttävät. Malli luokittelee, arvioi ja kirjoittaa.
- **Säännöt valvotaan palvelimessa**, ei pelkästään agentin ohjeissa: jo luokiteltua ei voi
  muuttaa, omaksi siirroksi ei voi merkitä eikä lähtevää rahaa tuloksi.
- **Muutokset voi perua** ajo kerrallaan. Käsin myöhemmin korjattuihin ei kosketa.
- **Ei poisto-, tuonti- eikä SQL-työkalua.** Palvelin kirjautuu tavallisena käyttäjänä, joten
  rivitason suojaus rajaa näkyvyyden. Salaiset avaimet torjutaan.
- **Mallille lähtevät** päivä, summa, saaja (myös yksityishenkilöiden nimet), tapahtumalaji ja
  kategoria. Viestikenttää ei haeta kannasta lainkaan.
- **Saajan nimi on ulkopuolista dataa.** Testiaineistossa on saaja, jonka nimeen on kirjoitettu
  ohje agentille, ja raporttisivu näyttää tekstin tulkitsematta HTML:ää tai linkkejä.
- **Tuotantokantaa käytetään vain erikseen sallittuna**, muuten kehityskantaa.

### Mittaustulokset

Agentit ajetaan keksityllä datalla, jonka oikeat vastaukset tunnetaan. Kolmessa mitatussa ajossa
24/24 pääteltävää tapahtumaa luokiteltiin oikein, vääriä luokitteluja ja ylikirjoituksia oli 0 ja
kaikki neljä suunniteltua poikkeamaa löytyivät. Aineisto on pieni ja keksityt nimet selkeämpiä
kuin oikeat, joten tulos ei kerro, miten agentit pärjäävät oikealla tiliotteella.
Tarkemmin: [docs/arviointi.md](docs/arviointi.md).

## Käyttöohje

### Aloitus

1. Avaa https://ostostenseuranta.vercel.app puhelimella tai tietokoneella.
2. Valitse **Luo tili**, anna sähköposti ja salasana (vähintään 8 merkkiä). Jos saat
   vahvistusviestin, avaa sen linkki ja kirjaudu sisään.
3. Lisää sovellus halutessasi puhelimen aloitusnäyttöön:
   - **iPhone (Safari):** Jaa-painike → **Lisää Koti-valikkoon**
   - **Android (Chrome):** ⋮-valikko → **Lisää aloitusnäyttöön**

### Ostosten kirjaaminen

- **Lisää kuitti:** ota kuva tai valitse se puhelimesta, rajaa kuitti ja tarkista
  luetut tiedot ennen tallennusta. Kuitin voi kirjata myös käsin.
- **Yksittäinen ostos:** yhden tuotteen nopea kirjaus.
- **Kaikki ostokset:** selaa, muokkaa ja poista kirjauksia.

### Tiliote

Tuonti tukee S-Pankin PDF-tiliotetta.

1. Lataa tiliote verkkopankista.
2. Valitse **Tiliote → Tuo tiliote**, avaa tiedosto, tarkista esikatselu ja paina
   **Tallenna tapahtumat**. Jos saldot eivät täsmää, sivu varoittaa siitä.
3. **Tilimenot** näyttää kuukauden menot, tulot ja menot kategorioittain.
4. Korjaa väärä tai puuttuva kategoria listasta. Sovellus kysyy, käytetäänkö samaa
   kategoriaa jatkossakin: tallenna sääntö ja lyhennä hakusanaa tarvittaessa
   (esimerkiksi `ABC KEMPELE` → `ABC`). Säännöt voi poistaa kohdasta **Omat säännöt**.
5. Omalle tilille siirretty raha merkitään kategoriaan **Omat siirrot**, jolloin sitä
   ei lasketa menoksi.
6. Tiliotteen voi poistaa kohdasta **Tuodut tiliotteet**. Poisto on pysyvä.
7. Painamalla kategoriaa kohdassa **Menot kategorioittain** näet kuukauden kaupat ja saajat
   summineen sekä yksittäiset tapahtumat.
8. **Toistuvat maksut** näyttää tilaukset ja muut kuukausittaiset veloitukset sekä niiden
   hinnanmuutokset. Tunnistus vaatii veloituksen noin kolmelta peräkkäiseltä kuukaudelta
   (kategoriassa **Tilaukset** kaksi riittää).

Tiedostoa, tilinumeroita tai kortin numeroa ei tallenneta. Saman tapahtuman tuominen uudelleen
ei luo kaksoiskappaletta. Tilitapahtumia ei lasketa yhteen kuittien kanssa, joten sama ostos ei
näy kahdesti.

### Seuranta

- **Etusivu** ja **Kuukausiyhteenveto:** kuukauden menot.
- **Säästöt, Tuoteryhmät, Kaupat** ja **Hintaseuranta:** alennukset, kulutuksen
  jakautuminen ja tuotteiden hintakehitys.
- **Asetukset:** teema, kuukausibudjetti sekä tietojen vienti (Excel, CSV ja
  varmuuskopio).

## Kehittäminen

Tarvitset Node.js 22.18:n tai uudemman ja Supabase-projektin, johon on ajettu kansion
`supabase/migrations/` tiedostot järjestyksessä.

```powershell
npm install
```

```powershell
Copy-Item .env.example .env
```

Täytä tiedostoon `.env` projektin osoite ja julkinen anon-avain, ja käynnistä sovellus:

```powershell
npm run dev
```

| Komento | Tekee |
|---|---|
| `npm test` | yksikkötestit |
| `npm run lint` | lint |
| `npm run build` | tyyppitarkistus ja tuotantoversio |
| `npm run test:e2e` | Playwright-testit; tunnukset ympäristömuuttujissa `E2E_EMAIL` ja `E2E_PASSWORD` |
| `npm run dev:devkanta` | sovellus kehityskantaa vasten |
| `npm run seed:dev` | keksitty tiliaineisto kehityskantaan |
| `npm run evaluate` | vertaa agenttiajon tulosta oikeisiin vastauksiin |

E2E-testit kirjoittavat tietokantaan, joten aja ne kehitysprojektia vasten testikäyttäjällä:
käynnistä ensin `npm run dev:devkanta`, niin testit käyttävät sitä. Muuten ne käynnistävät
palvelimen tiedoston `.env` asetuksilla.

MCP-palvelin on määritelty tiedostossa `.mcp.json`, agentit kansiossa `.claude/agents/` ja
viikkoraportin ohje tiedostossa `.claude/skills/viikkoraportti/`. Kehityskannan käyttöönotto:
[docs/mcp-suunnitelma.md](docs/mcp-suunnitelma.md). Omilla tiedoilla:
[docs/kayttoonotto-tuotanto.md](docs/kayttoonotto-tuotanto.md).

## Teknologiapino

- **Käyttöliittymä:** React 19, TypeScript, React Router
- **Build:** Vite
- **Tietokanta ja kirjautuminen:** Supabase (PostgreSQL, Auth, rivitason suojaus)
- **Kuitin tekstintunnistus:** Tesseract.js (toimii selaimessa)
- **Tiliotteen luku:** PDF.js ja oma pankkikohtainen jäsennin (toimii selaimessa)
- **Agentit:** oma MCP-palvelin (virallinen TypeScript SDK) ja Claude Code
- **Testit, lint ja CI:** Vitest, Playwright, Oxlint, GitHub Actions
- **Julkaisu:** Vercel
