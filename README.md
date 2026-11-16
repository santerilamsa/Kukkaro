# Ostostenseuranta

Sovellus kuittien ja ostosten seurantaan: kuukauden menot, alennuksista syntyneet
säästöt, tuoteryhmät, kaupat ja tuotteiden hintakehitys. Kuitin voi lukea kuvasta
(tekstintunnistus selaimessa) tai kirjata käsin.

Tekniikka: React + TypeScript (Vite), Supabase (tietokanta ja kirjautuminen),
Tesseract.js (kuitin luku). Tarkempi suunnitelma: [SUUNNITELMA.md](SUUNNITELMA.md).

## Kehitys omalla koneella

1. Asenna riippuvuudet: `npm install`
2. Kopioi `.env.example` tiedostoksi `.env` ja täytä Supabase-projektin tiedot
   (Supabase → Project Settings → API Keys ja Data API).
3. Käynnistä: `npm run dev` ja avaa näytetty osoite.

Tietokannan rakenne on kansiossa `supabase/migrations/`. Uudet tiedostot ajetaan
Supabasen SQL Editorissa vanhimmasta uusimpaan.

## Julkaisu (Vercel)

Sovellus julkaistaan Verceliin, joka rakentaa ja julkaisee sen automaattisesti
jokaisesta `main`-haaran pushista.

Ensimmäisellä kerralla:

1. Kirjaudu osoitteessa vercel.com GitHub-tunnuksilla.
2. **Add New → Project** → valitse `Ostostenseuranta` (anna Vercelille pääsy repoon).
3. Framework tunnistuu automaattisesti (Vite). Lisää **Environment Variables**:
   - `VITE_SUPABASE_URL` – sama kuin `.env`-tiedostossa
   - `VITE_SUPABASE_ANON_KEY` – sama kuin `.env`-tiedostossa (publishable key)
4. **Deploy**. Sovellus saa osoitteen, esim. `https://ostostenseuranta.vercel.app`.
5. Supabasessa: **Authentication → URL Configuration**
   - **Site URL**: Vercelin osoite
   - **Redirect URLs**: lisää Vercelin osoite ja `http://localhost:5173`

## Puhelimeen

Avaa Vercelin osoite puhelimen selaimessa ja kirjaudu sisään, sitten:

- **iPhone (Safari):** Jaa-painike → **Lisää Koti-valikkoon**
- **Android (Chrome):** ⋮-valikko → **Asenna sovellus** / **Lisää aloitusnäyttöön**

Sovellus aukeaa omana kuvakkeenaan ilman selaimen palkkeja.
