# Kukkaro

Sovellus, joka näyttää mihin rahat menevät. Kuitit luetaan kuvasta ja tiliotteet
PDF:stä, ja tekoälyagentit tekevät tiliotteesta viikkoraportin.

**Kokeile:** https://kukkaro.vercel.app/

<p>
  <img src="docs/kuvat/etusivu.png" alt="Etusivu: kuukauden menot, säästöt ja budjetti" width="260">
  <img src="docs/kuvat/tilimenot.png" alt="Tilimenot: menot kategorioittain" width="260">
  <img src="docs/kuvat/viikkoraportti.png" alt="Viikkoraportti" width="260">
</p>

Kuitin luku kuvasta ja hintaseuranta:

<p>
  <img src="docs/kuvat/kuitin-luku.png" alt="Kuitin luku kuvasta: tunnistetut tuotteet, hinnat ja tuoteryhmät tarkistettavina" width="260">
  <img src="docs/kuvat/hintaseuranta.png" alt="Hintaseuranta: tuotteen hinnan kehitys ja halvin ja kallein osto" width="260">
</p>

Ateria-avustaja ehdottaa viikon ateriat ja kauppalistan budjetin mukaan. Ehdotus on luonnos, jonka käyttäjä tarkistaa ja hyväksyy:

<p>
  <img src="docs/kuvat/ateriasuunnitelma.png" alt="Ateria-avustajan luonnos: ateriat, kauppalista, hinta-arvio ja Hyväksy-painike" width="520">
</p>

Agentti toiminnassa Claude Codessa: komento `/ateriasuunnitelma` käynnistää aliagentin, joka hakee ostohistorian MCP-työkaluilla ja tallentaa luonnoksen:

<p>
  <img src="docs/kuvat/agentti.png" alt="Claude Code: /ateriasuunnitelma käynnistää ateriasuunnittelija-agentin, joka tekee ateriat ja kauppalistan" width="420">
</p>

Kuvien tiedot ovat keksittyjä, paitsi ateriasuunnitelman kuvassa, jossa ostohistoria on tekijän omilta kuiteilta. Kuitin luvun kuvassa kuitti on keksitty, ja agenttikuva on Claude Codesta oikealla datalla.

## Ominaisuudet

- Kuitin lukeminen kuvasta tai kirjaus käsin
- Menot, säästöt, budjetti ja hintaseuranta
- Tiliotteen tuonti, luokittelu ja toistuvien maksujen tunnistus
- Tietojen vienti: Excel (yhteenveto, tuoteryhmät, kaupat ja tuoterivit kuukaudelta), CSV ja JSON-varmuuskopio
- Viikkoraportti: kolme agenttia (luokittelu, poikkeamat, raportti) oman MCP-palvelimen kautta
- Ateria-avustaja: agentti ehdottaa viikon ateriat ja kauppalistan budjetin mukaan ostohistoriasta, ja sinä tarkistat ja hyväksyt luonnoksen sovelluksessa

## MCP-palvelin

Oma MCP-palvelin ([mcp/](mcp/)) antaa tekoälyagentille rajatut työkalut tiliote-, kuitti- ja budjettitietoihin.
Vapaata SQL:ää agentti ei voi ajaa.

```mermaid
flowchart LR
    Sovellus["Sovellus<br/>(React, Vercel)"] -->|kirjautunut käyttäjä| DB[("Supabase<br/>rivitason suojaus")]
    Agentti["Claude Code<br/>-agentit"] -->|rajatut työkalut| MCP["MCP-palvelin"]
    MCP -->|lukijatili: vain luku| DB
    MCP -.->|vain luonnokset| DB
    DB --> Sovellus
    Sovellus -->|"ihminen hyväksyy<br/>tai hylkää"| DB
```

| Työkalu | Mitä tekee |
|---|---|
| `hae_tapahtumat` | tapahtumat päivien tai kategorian mukaan |
| `kuukausiyhteenveto` | kuukauden menot ja tulot kategorioittain |
| `hae_toistuvat_maksut` | tilaukset ja muut kuukausimaksut |
| `uudet_tapahtumat` | edellisen raportin jälkeen tuodut tapahtumat |
| `etsi_poikkeamat` | hinnanmuutokset, tuplaveloitukset ja isot kulut |
| `hae_ostohistoria` | mitä kuittien mukaan ostetaan, kuinka usein ja millä hinnalla |
| `arvioi_kauppalista` | kauppalistan hinta-arvio ostohistoriasta ja budjetin ylitys |
| `tallenna_ateriasuunnitelma` ✏️ | tallentaa ateriasuunnitelman ja kauppalistan luonnoksena |
| `hae_budjetti` | kuluvan kuun budjetti ja käytetty summa |
| `hae_viimeisin_raportti` | viimeksi tallennettu viikkoraportti |
| `hae_agentin_ajot` | agentin voimassa olevat luokittelut |
| `paivita_kategoria` ✏️ | luokittelee yhden luokittelemattoman tapahtuman |
| `peru_ajon_muutokset` ✏️ | peruu yhden ajon luokittelut |
| `tallenna_raportti` ✏️ | tallentaa viikkoraportin |

### Turvamalli

- **Oletuksena vain luku.** Kirjoittavat työkalut (✏️) ovat olemassa vain, kun asetuksissa on
  `MCP_KIRJOITUS=kylla`. Muuten agentti ei edes näe niitä.
- **Lukuoikeus valvotaan tietokannassa.** Lukutilassa palvelimelle voi antaa erillisen lukijatilin,
  jolle rivitason suojaus sallii omistajan tietoihin vain lukemisen
  ([migraatio](supabase/migrations/20261214100000_mcp_reader.sql),
  [testi](supabase/tests/mcp_reader_rls.sql); kuiteille ja budjetille
  [migraatio](supabase/migrations/20261216200000_mcp_reader_shopping.sql) ja
  [testi](supabase/tests/mcp_reader_shopping_rls.sql)).
- **Agentti ehdottaa, ihminen päättää.** Ateriasuunnitelman luonnoksen tallennus on ainoa kirjoitus, jonka lukijatili saa tehdä. Tietokanta sallii vain uudet luonnokset: hyväksyminen, muokkaus ja poisto kuuluvat omistajalle ([migraatio](supabase/migrations/20261217100000_meal_plans.sql), [testi](supabase/tests/meal_plans_rls.sql)). Hinnat laskee palvelin ostohistoriasta, ei malli.
- **Tiukat rajat.** Tuntemattomat parametrit ja mahdottomat päivät hylätään, ja listoilla on yläraja.
- **Selkeät virheet.** Agentti saa virheen luokan ja toimintaohjeen. Tietokannan oma virheteksti
  menee vain palvelimen lokiin.
- **Vähemmän dataa mallille.** Palvelin ei hae tapahtumien viestikenttää lainkaan.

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

