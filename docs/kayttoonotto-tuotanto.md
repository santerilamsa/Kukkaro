# Agenttien käyttöönotto omilla tiedoilla

Päätös 3.12.2026: vaiheen 5 jälkeen agentit otetaan käyttöön tuotantokannassa.

Mallille lähtevät päivä, summa, saaja (myös yksityishenkilöiden nimet), tapahtumalaji ja
kategoria. Viestikenttää ei haeta kannasta.

## Askeleet

1. **Varmuuskopio:** sovelluksessa Asetukset → Tietojen vienti → JSON. Säilytä tiedosto
   projektikansion ulkopuolella.
2. **Tietokanta:** aja tuotantoprojektin SQL Editorissa järjestyksessä
   `supabase/migrations/20261203080000_agent_category.sql` ja
   `supabase/migrations/20261203100000_weekly_reports.sql`.
3. **Asetukset:** kopioi `.env.tuotanto.example` tiedostoksi `.env.tuotanto.local`, täytä se ja
   vaihda `SALLI_TUOTANTO=kylla`.
4. **Vain luokittelija:** avaa uusi Claude Code -sessio ja pyydä: "Käytä luokittelija-agenttia
   luokittelemattomiin tapahtumiin." Tarkista tulos sovelluksen Tilimenot-sivulla. Perumiseen:
   "Näytä agentin ajot ja peru viimeisin."
5. **Viikkoraportti:** kun luokittelut näyttävät oikeilta, "Tee viikkoraportti".
6. **Ajastus:** muutetaan ajastettu tehtävä koskemaan tuotantoa vasta, kun kohdat 4–5 ovat
   onnistuneet.

## Takaisin kehityskantaan

Vaihda `SALLI_TUOTANTO=ei` ja avaa uusi sessio. Asetus koskee jokaista tässä projektissa
avattavaa sessiota ja ajastettua tehtävää: niin kauan kuin se on `kylla`, ne näkevät oikeat
tietosi. Testidatan komennot (`seed:dev`, `evaluate`) käyttävät aina kehityskantaa.
