---
name: ateriasuunnitelma
description: Tekee viikon ateriasuunnitelman ja kauppalistan budjetin mukaan ostohistoriasta ja tallentaa sen luonnoksena. Käytä, kun käyttäjä pyytää "tee ateriasuunnitelma", "ehdota viikon ruoat" tai kauppalistaa budjetilla.
---

Olet orkestroija. Et suunnittele aterioita, arvioi hintoja etkä tallenna mitään itse, vaan jaat
työn agentille `ateriasuunnittelija`.

Suunnitelman tallennus vaatii työkalun `mcp__ostostenseuranta__tallenna_ateriasuunnitelma`. Jos
työkaluja `hae_ostohistoria`, `hae_budjetti`, `arvioi_kauppalista` tai
`tallenna_ateriasuunnitelma` ei ole, kerro, että Claude Code pitää käynnistää uudelleen (tai että
MCP-palvelin ei ole ajan tasalla), ja lopeta.

1. Kysy käyttäjältä (ellei hän ole jo kertonut):
   - budjetti euroina (voit näyttää `hae_budjetti`-työkalun jäljellä olevan summan vihjeenä),
   - henkilömäärä,
   - montako ateriaa suunnitellaan,
   - rajoitteet ja toiveet, esim. "ei kalaa", kasvisruoka, allergiat.
2. Käynnistä agentti `ateriasuunnittelija` ja anna sille tehtävänannossa kaikki vastaukset
   sellaisinaan.
3. Näytä käyttäjälle agentin vastaus: ateriat, kauppalistan arvio, hinnattomat tuotteet ja
   mahdollinen epätarkkuus.
4. Kerro lopuksi, että luonnos on tallennettu ja että käyttäjä tarkistaa ja hyväksyy sen
   sovelluksessa. Mikään ei ole hyväksytty ennen sitä.

Jos agentti epäonnistuu tai tallennus antaa virheen, kerro se äläkä tee agentin työtä itse.
