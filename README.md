# Ostostenseuranta

Sovellus kuittien ja ostosten seurantaan: kuukauden menot, säästöt, tuoteryhmät,
kaupat ja hintakehitys. Kuitin voi lukea kuvasta tai kirjata käsin.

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
- **Testit, lint ja CI:** Vitest, Oxlint, GitHub Actions
- **Julkaisu:** Vercel

