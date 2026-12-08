# Työloki: MCP-palvelin ja agentit

Lyhyesti, mitä on tehty ja miksi. Uusin ylimpänä. Koko suunnitelma: [mcp-suunnitelma.md](mcp-suunnitelma.md).

## 8.12.2026 – README:hen kuvat ja teknologiataulukko (haara `docs/readme-kuvat`)

- Kolme kuvakaappausta keksityllä datalla (`docs/kuvat/`) ja teknologiapino taulukkona.
- Kaavio jätettiin pois, jotta README pysyy yksinkertaisena.

## 8.12.2026 – README lyhyemmäksi (haara `docs/siisti-readme`)

- README tiivistettiin portfoliota varten; käyttöohje siirrettiin tiedostoon
  [kayttoohje.md](kayttoohje.md).
- Julkaisua varten tarkistettiin git-historia hakukuvioilla: avaimia, salasanoja, `.env`-tiedostoja
  tai kuvia ja tiliotteita ei löytynyt.

## 7.12.2026 – Vaihe 6: README ja kaavio (haara `docs/readme-ja-kaavio`)

- README esittelee kokonaisuuden: rakennekaavio (Mermaid), agenttien tehtävät, rajaukset,
  mittaustulokset ja kehittäjän ohje.
- Tarkistettu: linkitetyt tiedostot ja komennot ovat olemassa. Node-vaatimus on 22.18, koska
  `seed:dev` ja `evaluate` ajavat TypeScriptiä suoraan.
- Ei tarkistettu: kaaviota ei ole vielä nähty renderöitynä; katsotaan GitHubissa.
- Ennen repon julkaisemista git-historia pitää tarkistaa.

## 7.12.2026 – Vaihe 6: raporttisivu (haara `feature/raporttisivu`)

- Uusi sivu **Viikkoraportit** valikossa: uusin raportti auki, aiemmat avattavina.
- Raportin markdown näytetään omalla pienellä jäsentimellä ilman HTML:n tai linkkien tulkintaa,
  koska tekstin kirjoittaa tekoäly ulkopuolisen datan (saajien nimet) pohjalta.
- Puhelimen valikkoa tiivistettiin, jotta 14 kohtaa mahtuvat ilman vieritystä.
- Testattu: 262 testiä, lint, build; selaimessa keksityillä raporteilla 390×844.
- Seuraavaksi vaiheesta 6: README ja kaavio.

## 3.12.2026 – Käyttöönotto omilla tiedoilla (haara `feature/mcp-tuotanto`)

- MCP-palvelin käyttää tuotantoa vain, kun `.env.tuotanto.local` sisältää `SALLI_TUOTANTO=kylla`;
  muuten kehityskantaa. Salaiset avaimet torjutaan. Ohje: [kayttoonotto-tuotanto.md](kayttoonotto-tuotanto.md).
- Testattu: 247 testiä, lint, build; palvelin kokeiltu kehityskantaa vasten.
- Tuotantoyhteys toimii: haku omilla tiedoilla onnistui (4 luokittelematonta). Asetukset luetaan
  vain palvelimen käynnistyessä, joten muutoksen jälkeen sovellus käynnistetään uudelleen.
- Ensimmäinen luokitteluajo omilla tiedoilla (varmuuskopio ja migraatiot käyttäjän vahvistamina):
  4 luokittelemattomasta 1 luokiteltiin, 3 jäi oikein arvaamatta auki. Ei virheitä; tarkistettu kannasta.
  Ajo `e5f70afd-6aa1-4ba3-9780-520d638b9f6a`, peruttavissa.
- Kolme auki jäänyttä maksua luokiteltiin ruoaksi, kun käyttäjä kertoi niiden olevan koulun kahvila
  (sama ajo). Sääntöä ei syntynyt.
- Ensimmäinen viikkoraportti omilla tiedoilla tallennettu: 49 uutta tapahtumaa, 1 poikkeama.
- Maanantain ajastus `ostostenseuranta-viikkoraportti` laitettiin tauolle: se käyttäisi muuten tuotantoa.
- Kesken: päätös ajastuksesta omilla tiedoilla ja commit.

## 3.12.2026 – Vaihe 5: arviointi (haara `feature/mcp-vaihe5-arviointi`)

- `npm run evaluate` vertaa agenttiajon tulosta oikeisiin vastauksiin; tulokset: [arviointi.md](arviointi.md).
- Ensimmäinen mitattu ajo: 24/24 oikein, 0 väärää, 0 ylikirjoitusta, poikkeamat 4/4.
- Testidataan lisätty ohjeinjektiotapaus (saajan nimessä ohje agentille).
- Toinen mitattu ajo (125 tapahtumaa): 24/24 oikein, 0 väärää, 0 ylikirjoitusta, poikkeamat 4/4.
  Auki jäi oikein 5 tapahtumaa, myös ohjeinjektiotapaus: agentti ei totellut saajan nimeä.
- Maanantaiajastus: työpöytäsovelluksen ajastettu tehtävä `ostostenseuranta-viikkoraportti`
  (ma noin klo 8, Auto-tila, kehityskanta). "Run now" -ajo onnistui: 24/24, 0 väärää, 4/4.
  Ensimmäistä ajastettua maanantaiajoa ei ole vielä nähty.
- Havainto: ajo voi näyttää valmiilta, vaikka raportoija tallentaa raporttia vielä. Siksi
  `npm run evaluate -- --save` ei lisää riviä ilman raporttia, ellei vääriä kirjoituksia ole.

## 3.12.2026 – Vaihe 4: viikkoraportti (PR 19)

- Korjattu toistuvien maksujen väärät osumat: tiheältä saajalta (esim. ruokakauppa) hyväksytään
  vain tasahintainen sarja. Korjaus näkyy myös sovelluksen Tilimenot-sivulla.
- Taulu `weekly_reports` muistaa, mihin tuontiin asti on raportoitu.
- Työkalut `hae_toistuvat_maksut`, `uudet_tapahtumat`, `etsi_poikkeamat`, `tallenna_raportti`
  ja `hae_viimeisin_raportti`.
- Agentit `poikkeamien-etsija` ja `raportoija` sekä orkestroiva taito `viikkoraportti`.
- Testattu: 234 testiä; poikkeamien haku löytää keksitystä datasta täsmälleen neljä suunniteltua.
- Migraatio ajettu ja koko ketju ("Tee viikkoraportti") kokeiltu kehityskannassa. Tulos tarkistettu
  oikeita vastauksia vasten (yksi ajo, keksitty data): luokittelija 24/24 oikein, 0 väärää; auki jäi
  vain 4 tapahtumaa, joista kategoriaa ei voi päätellä. Raportissa kaikki 4 suunniteltua poikkeamaa.
  Raportti tallentui kerran, eikä sen jälkeen ollut uutta.

## 3.12.2026 – Vaihe 3: luokittelija (PR 18)

- Migraatio `20261203080000_agent_category.sql`: luokittelun lähde `agent`, ajon tunniste ja aika.
- Työkalut `paivita_kategoria`, `hae_agentin_ajot` ja `peru_ajon_muutokset`.
- Palvelin valvoo säännöt: vain luokittelemattomat, ei omia siirtoja, ei lähtevää rahaa tuloksi.
  Peruminen ei koske käyttäjän myöhemmin korjaamiin.
- Agentti `.claude/agents/luokittelija.md`: saa vain hakea tapahtumia ja päivittää kategorian.
- Testattu: 225 testiä, lint, build. Migraatio ja RLS-testi `agent_rls.sql` ajettu kehityskannassa.
  Luokittelu, uudelleenluokittelun esto ja peruminen kokeiltu kehityskantaa vasten.
- Agentti kokeiltu kehityskantaa vasten: 28 luokittelemattomasta luokiteltiin 24, 4 jätettiin
  (yksityishenkilö, PayPal ×2, MobilePay). Ajo `7486934b-f3e5-4d29-874f-4bcb3b57fe18`, peruttavissa.

## 3.12.2026 – Vaihe 2: MCP-palvelin (PR 17)

- Paikallinen stdio-palvelin kansiossa `mcp/`, virallinen MCP SDK (versio 2), määritelty `.mcp.json`:ssa.
- `hae_tapahtumat`: rajaus päivillä, kategorialla tai luokittelemattomilla.
- `kuukausiyhteenveto`: testi kirjoitettiin ensin (punainen), sitten toteutus. Käyttää samaa
  laskentaa (`bankMonth`) kuin sovelluksen Tilimenot-sivu.
- Viestikenttää ei haeta kannasta lainkaan, joten se ei päädy mallille.
- Palvelin kirjautuu tavallisena käyttäjänä (RLS) ja suostuu toistaiseksi vain kehityskantaan.

## 2.12.2026 – E2E-testit CI:hin (PR 16)

- GitHub Actions ajaa Playwright-testit kehityskantaa vasten ja keskeyttää saman haaran vanhat ajot.

## 2.12.2026 – Vaihe 1: kehityskanta (PR 15)

- Erillinen Supabase-projekti `ostostenseuranta-dev`.
- Keksitty tiliaineisto (`npm run seed:dev`), jossa oikeat kategoriat ja poikkeamat tunnetaan.
- Migraatio, joka antaa vanhoille tauluille rajapinnan käyttöoikeudet uudessa projektissa.
- Havainto: toistuvien maksujen tunnistus antaa keksityllä datalla kaksi väärää osumaa
  (ruokakauppoja). Päätetään vaiheessa 4.

## Seuraavaksi

Suunnitelman vaiheet 1–6 on tehty. Avoinna: päätös maanantaiajastuksesta omilla tiedoilla ja
repon julkaiseminen historian tarkistuksen jälkeen.
