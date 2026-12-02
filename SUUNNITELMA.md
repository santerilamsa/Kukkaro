# Ostostenseuranta – suunnitelma

> Alkuperäinen suunnitelma. Toteutuksessa kuitti luetaan Tesseract.js:llä selaimessa
> (ei Claude API:a eikä Edge Functionia), eikä kuitin kuvaa tallenneta. Nykyiset
> toiminnot on kuvattu [README:ssä](README.md) ja tiliotteen tuonti tiedostossa
> [docs/tiliote-suunnitelma.md](docs/tiliote-suunnitelma.md).

Sovellus, johon lisätään kuitteja (kuvana tai käsin). Se laskee kuukauden menot ja
alennuksista syntyneet säästöt (esim. -30 % lihasta).

## Tekniikka

| Osa | Valinta | Miksi |
|---|---|---|
| Käyttöliittymä | React + TypeScript (Vite) | Toimii selaimessa ja puhelimen kotinäytöllä |
| Mobiilisovellus (myöhemmin) | Capacitor | Sama koodi Androidille ja iPhonelle |
| Tietokanta | Supabase (PostgreSQL) | SQL sopii summiin ja kuukausiyhteenvetoihin |
| Kirjautuminen | Supabase Auth | Valmis, tiedot omalla käyttäjällä |
| Kuitin kuvat | Supabase Storage | Alkuperäinen kuva säilyy |
| Kuitin luku | Claude (kuvantunnistus) Supabase Edge Functionin kautta | API-avain pysyy palvelimella |

## Toiminnot

1. **Kuitin lisäys kuvasta**: kuva → tekoäly lukee kaupan, päivän, tuotteet, hinnat,
   alennukset ja tuoteryhmät → käyttäjä tarkistaa/korjaa → tallennus.
2. **Käsin kirjaus**: sama lomake ilman kuvaa.
3. **Kuukausiyhteenveto**: menot yhteensä ja tuoteryhmittäin, säästöt yhteensä ja
   tuoteryhmittäin, kehitys kuukausittain kaaviona.
4. **Budjetti (myöhemmin, valinnainen)**: kuukausibudjetti ja paljonko jäi käyttämättä.

## Tietokanta

- `categories` – tuoteryhmät (oletukset + käyttäjän omat)
- `receipts` – kauppa, päivämäärä, kokonaissumma, kuvan polku, käyttäjä
- `receipt_items` – kuitti, tuotenimi, tuoteryhmä, hinta (alennuksen jälkeen),
  alennus euroina, alennusprosentti
- `budgets` – kuukausi ja summa (myöhemmin)

Rivitason suojaus (RLS): jokainen näkee vain omat tietonsa.

## Vaiheet

1. Projektin runko (Vite + React + TS)
2. Supabase-tietokannan rakenne (SQL-migraatio)
3. Kirjautuminen
4. Käsin kirjaus ja kuittilista
5. Kuukausiyhteenveto ja kaaviot
6. Kuitin kuvan lähetys + tekoälyluku (Edge Function)
7. Mobiilisovellukseksi (PWA, myöhemmin Capacitor)

Jokainen vaihe on oma commit.

## Käyttäjän tehtävät

- Luo Supabase-tili ja -projekti (supabase.com), anna projektin URL ja anon-avain `.env`-tiedostoon.
- Hanki Claude API -avain (console.anthropic.com) ja tallenna se Supabaseen salaisuutena
  (ei koskaan koodiin).
