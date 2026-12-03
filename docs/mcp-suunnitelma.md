# Oma MCP-palvelin ja viikkoraportin agentit – suunnitelma

Tila 3.12.2026: vaiheet 1–5 valmiit (tulokset: [arviointi.md](arviointi.md)). Ajastus on kokeiltu käsin käynnistettynä. Seuraavaksi vaihe 6.

Tavoite on portfolioon sopiva ja oikeasti toimiva kokonaisuus: oma MCP-palvelin
tiliotedatan päälle ja agentit, jotka tekevät siitä viikkoraportin.

## Päätökset

| Aihe | Päätös |
|---|---|
| Agentit | Claude Code tilauksella: orkestroija-skill ja subagentit, määrittelyt versionhallintaan |
| Palvelin | TypeScript, virallinen MCP SDK, paikallinen stdio-palvelin kansiossa `mcp/`, käyttää `src/lib`-funktioita |
| Tunnistautuminen | tavallinen käyttäjä, joten RLS rajaa näkyvyyden; ei `service_role`-avainta |
| Aineisto | ensin vain tiliote; ensin kehityskanta keksityllä datalla |
| Yksityisyys | mallille päivä, summa, saaja, tapahtumalaji ja kategoria; ei viestikenttää |
| Työnjako | laskenta testatussa koodissa; malli luokittelee epäselvät, arvioi poikkeamat ja kirjoittaa raportin |
| Ajastus | Claude-työpöytäsovelluksen ajastettu tehtävä maanantaiaamuisin |
| Raportti | taulu Supabasessa (muistaa, mihin asti on raportoitu), sivu sovellukseen myöhemmin |

## Työkalut

| Työkalu | Tehtävä | Kirjoittaa |
|---|---|---|
| `hae_tapahtumat` | rajaus päivämäärällä, kategorialla tai luokittelemattomilla | ei |
| `kuukausiyhteenveto` | summat kategorioittain | ei |
| `hae_toistuvat_maksut` | tilaukset, uudet ja hinnan muutokset | ei |
| `etsi_poikkeamat` | uudet tilaukset, hinnanmuutokset, tuplaveloitukset ja isot kulut | ei |
| `uudet_tapahtumat` | edellisen raportin jälkeen tuodut | ei |
| `paivita_kategoria` | vain luokittelemattomat; ei omia siirtoja, ei menoa tuloksi | kyllä |
| `hae_agentin_ajot` | ajot, joiden luokitteluja on voimassa | ei |
| `peru_ajon_muutokset` | palauttaa yhden ajon luokittelut | kyllä |
| `tallenna_raportti` | tallentaa viikkoraportin, sama tiliote vain kerran | kyllä |
| `hae_viimeisin_raportti` | viimeksi tallennettu raportti | ei |

Poisto-, tuonti- tai vapaata SQL-työkalua ei tehdä. Säännöt valvotaan palvelimessa,
ei pelkästään agentin ohjeissa.

## Agentit

Järjestys: luokittelija → poikkeamien etsijä → raportoija. Kullakin on vain omat työkalunsa.

- Luokittelija kirjoittaa vain varmat tapaukset luokittelemattomiin ja merkitsee ne `agent`-lähteellä.
  Epävarmat ja uudet säännöt se vain ehdottaa. Perumisen käynnistää vain käyttäjä.
- Poikkeamat: uusi toistuva maksu, toistuvan maksun hinnanmuutos, sama saaja ja summa kahdesti
  samana päivänä, sekä yli 100 € meno, joka on vähintään kolminkertainen saajan tavalliseen
  verrattuna tai menee uudelle saajalle.
- Raportti koskee edellisen raportin jälkeen tuotuja tapahtumia. Jos uutta ei ole, se todetaan.

## Vaiheet

Jokaisella vaiheella on oma haaransa ja pull requestinsa.

| Vaihe | Sisältö | Valmis kun |
|---|---|---|
| 1 | kehitysprojekti, migraatiot, keksitty testidata | sovellus toimii kehityskantaa vasten |
| 2 | MCP-palvelin ja lukutyökalut `hae_tapahtumat`, `kuukausiyhteenveto` | Claude Code vastaa niillä kysymyksiin menoista |
| 3 | `paivita_kategoria`, perumistyökalu, luokittelija | luokittelu toimii ja sen voi perua, RLS testattu |
| 4 | toistuvat maksut, poikkeamat, raporttitaulu, orkestroija ja muut agentit | "tee viikkoraportti" toimii alusta loppuun |
| 5 | arviointi, mittarit, maanantaiajastus | tulokset kirjattu, ajastettu ajo onnistunut |
| 6 | raporttisivu, README ja kaavio | portfoliovalmis |

Vaiheessa 2 `kuukausiyhteenveto` on omistajan itse kirjoitettava harjoitus.

**Tuotantoon** agentit pääsevät vasta vaiheen 5 jälkeen erillisellä päätöksellä: arvioinnissa
nolla väärää kirjoitusta käsin tehtyihin tai jo luokiteltuihin, peruminen kokeiltu ja
JSON-varmuuskopio otettu. Repo muutetaan julkiseksi aikaisintaan lopuksi, kun historia on tarkistettu.

## Vaihe 4: viikkoraportin käyttöönotto

1. Aja kehitysprojektin SQL Editorissa `supabase/migrations/20261203100000_weekly_reports.sql`.
2. Aja samassa paikassa `supabase/tests/reports_rls.sql`.
3. Palauta testidata alkutilaan: `npm run seed:dev -- --reset`.
4. Avaa uusi Claude Code -sessio ja kirjoita "Tee viikkoraportti".

## Vaihe 3: luokittelijan käyttöönotto

1. Aja kehitysprojektin SQL Editorissa `supabase/migrations/20261203080000_agent_category.sql`.
2. Aja samassa paikassa `supabase/tests/agent_rls.sql` (tarvitsee toisen testikäyttäjän).
3. Avaa uusi Claude Code -sessio ja pyydä: "Käytä luokittelija-agenttia luokittelemattomiin tapahtumiin."
4. Peru ajo pyytämällä: "Näytä agentin ajot ja peru viimeisin."

## Vaihe 1: kehityskannan käyttöönotto

1. Luo Supabaseen uusi projekti (ilmaistaso).
2. Kopioi kaikki migraatiot leikepöydälle, liitä ne uuden projektin SQL Editoriin ja aja:

   ```powershell
   Get-Content supabase/migrations/*.sql -Raw | Set-Clipboard
   ```

3. Lisää testikäyttäjä: Authentication → Users → Add user, valitse **Auto Confirm User**.
4. Luo asetustiedosto ja täytä projektin osoite, anon-avain sekä testikäyttäjän tunnukset:

   ```powershell
   Copy-Item .env.devkanta.example .env.devkanta.local
   ```

5. Lisää keksitty data (`-- --reset` poistaa ensin testikäyttäjän tiliotteet ja säännöt):

   ```powershell
   npm run seed:dev
   ```

6. Käynnistä sovellus kehityskantaa vasten ja kirjaudu testikäyttäjällä:

   ```powershell
   npm run dev:devkanta
   ```

Sekä `seed:dev` että `dev:devkanta` pysähtyvät, jos osoite osoittaa tuotantoon.

## Keksitty data

`scripts/dev-data/generate.ts` tuottaa aina saman aineiston ajalta kesä–marraskuu 2026.
Se tuodaan kahtena tiliotteena (historia ja 23.11. alkava viikko). Mukana ovat uusi tilaus,
hinnanmuutos, tuplaveloitus, iso kulu uudelle saajalle sekä saajia, joita säännöt eivät tunne.
Jokaisella tapahtumalla on tiedossa oikea kategoria vaiheen 5 arviointia varten; sitä ei
tallenneta kantaan.
