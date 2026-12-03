# Harjoitus: työkalu `kuukausiyhteenveto`

Tämän kirjoitat itse. Mallina on `hae_tapahtumat`. Valmiina on laskenta: `bankMonth()`
tiedostossa `src/lib/bank/monthView.ts`.

## Mitä työkalun pitää tehdä

- Parametri `kuukausi` muodossa `"2026-11"`. Jos se puuttuu, käytetään uusinta kuukautta,
  jolta on tapahtumia (`latestMonth()`).
- Vastaus: kuukausi, tulot, menot, kategoriat summineen ja tapahtumamäärineen, sekä
  luokittelemattomien menojen osuus.
- Ei yksittäisiä tapahtumia (niitä varten on `hae_tapahtumat`) eikä viestikenttää.
- Vain lukeva.

## Vaiheet

1. **Tutki.** Mitä `bankMonth()` palauttaa? Katso myös `totalsOfTransactions` tiedostossa
   `src/lib/bank/preview.ts`. Mitkä kentät ovat mallille hyödyllisiä ja mitä jätät pois?
2. **Testi ensin.** Tee `mcp/tools/kuukausiyhteenveto.test.ts`, aineistona `testData()`.
   Laske odotetut luvut käsin: mitä marraskuulta pitäisi tulla?
3. **Funktio.** Tee `mcp/tools/kuukausiyhteenveto.ts`: puhdas funktio, joka saa `BankData`-olion
   ja argumentit ja palauttaa tavallisen olion.
4. **Rekisteröinti.** Lisää `mcp/server.ts`:ään `server.registerTool(...)`: nimi, kuvaus,
   `inputSchema` (zod) ja `annotations`. Mieti kuvaus huolella, sillä malli valitsee työkalun
   sen perusteella.
5. **Aja** `npm test`, `npm run lint` ja `npm run build`.
6. **Kokeile** uudessa Claude Code -sessiossa: "Mihin rahaa meni marraskuussa?"

## Pohdittavaksi (haastattelukysymyksiä)

- Miksi summat lasketaan koodissa eikä anneta mallin laskea niitä?
- Mitä tapahtuu, jos kuukaudelta ei ole tapahtumia? Entä jos `kuukausi` on `"marraskuu"`?
- Miksi työkalun funktio on erillään `server.ts`:stä?

Kun olet valmis tai jumissa, pyydä katselmusta. Pyydä vihje ennen valmista ratkaisua.
