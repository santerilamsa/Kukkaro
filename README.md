# Ostostenseuranta

Sovellus kuittien ja ostosten seurantaan: kuukauden menot, säästöt, tuoteryhmät,
kaupat ja hintakehitys. Kuitin voi lukea kuvasta tai kirjata käsin. Lisäksi
tiliotteelta, mihin koko kuukauden rahat kuluivat.

https://ostostenseuranta.vercel.app/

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


