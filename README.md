# Ostostenseuranta

Sovellus kuittien ja ostosten seurantaan: kuukauden menot, säästöt, tuoteryhmät,
kaupat ja hintakehitys. Kuitin voi lukea kuvasta tai kirjata käsin. Lisäksi
S-Pankin PDF-tiliotteelta näkee, mihin koko kuukauden rahat kuluivat.

https://ostostenseuranta.vercel.app/

## Käyttöohje

### Aloitus

1. Avaa https://ostostenseuranta.vercel.app puhelimella tai tietokoneella.
2. Valitse **Luo tili**, anna sähköposti ja salasana (vähintään 6 merkkiä). Jos saat
   vahvistusviestin, avaa sen linkki ja kirjaudu sisään.
3. Lisää sovellus halutessasi puhelimen aloitusnäyttöön:
   - **iPhone (Safari):** Jaa-painike → **Lisää Koti-valikkoon**
   - **Android (Chrome):** ⋮-valikko → **Lisää aloitusnäyttöön**

### Ostosten kirjaaminen

- **Lisää kuitti:** ota kuva tai valitse se puhelimesta, rajaa kuitti ja tarkista
  luetut tiedot ennen tallennusta. Kuitin voi kirjata myös käsin.
- **Yksittäinen ostos:** yhden tuotteen nopea kirjaus.
- **Kaikki ostokset:** selaa, muokkaa ja poista kirjauksia.

### Tiliote (S-Pankki)

1. Lataa tiliote PDF-tiedostona S-Pankin verkkopankista.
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

PDF luetaan omalla laitteellasi. Tiedostoa, tilinumeroita tai kortin numeroa ei
tallenneta. Saman tapahtuman tuominen uudelleen ei luo kaksoiskappaletta.
Tilitapahtumia ei lasketa yhteen kuittien kanssa, joten sama ostos ei näy kahdesti.

### Seuranta

- **Etusivu** ja **Kuukausiyhteenveto:** kuukauden menot.
- **Säästöt, Tuoteryhmät, Kaupat** ja **Hintaseuranta:** alennukset, kulutuksen
  jakautuminen ja tuotteiden hintakehitys.
- **Asetukset:** teema, kuukausibudjetti sekä tietojen vienti (Excel, CSV ja
  varmuuskopio).

## Teknologiapino

- **Käyttöliittymä:** React 19, TypeScript, React Router
- **Build:** Vite
- **Tietokanta ja kirjautuminen:** Supabase (PostgreSQL, Auth, rivitason suojaus)
- **Kuitin tekstintunnistus:** Tesseract.js (toimii selaimessa)
- **Tiliotteen luku:** PDF.js ja oma pankkikohtainen jäsennin (toimii selaimessa)
- **Testit, lint ja CI:** Vitest, Oxlint, GitHub Actions
- **Julkaisu:** Vercel

## Käynnistys omalla koneella (vain kehittäjille)

Sovelluksen käyttäjän ei tarvitse tehdä näitä, vaan yllä oleva käyttöohje riittää.

Tarvitset Node.js 22:n (vähintään 22.13) ja Supabase-projektin.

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

5. Testit:

   ```bash
   npm test
   ```

6. Selaintestit (E2E) käyvät läpi kuitin ja tiliotteen polut oikeaa tietokantaa
   vasten. **Käytä erillistä testitiliä.** Aseta tunnukset ympäristömuuttujiin
   `E2E_EMAIL` ja `E2E_PASSWORD`, asenna selain kerran ja aja testit:

   ```bash
   npx playwright install chromium
   ```

   ```bash
   npm run test:e2e
   ```

   Ilman tunnuksia testit ohitetaan. Tietokannan rivitason suojauksen voi tarkistaa
   ajamalla `supabase/tests/bank_rls.sql` Supabasen SQL Editorissa.
