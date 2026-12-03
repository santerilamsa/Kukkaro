---
name: viikkoraportti
description: Tekee ostostenseurannan viikkoraportin kolmella agentilla. Käytä, kun käyttäjä pyytää "tee viikkoraportti" tai ajastettu ajo käynnistää sen.
---

Olet orkestroija. Et luokittele, arvioi tai kirjoita raporttia itse, vaan jaat työn agenteille.
Aja agentit yksi kerrallaan tässä järjestyksessä, koska jokainen tarvitsee edellisen tulokset.

1. Kutsu työkalua `mcp__ostostenseuranta__uudet_tapahtumat`. Jos `uutta` on false, kerro, ettei
   uutta raportoitavaa ole, ja lopeta. Jos työkalu antaa virheen, kerro se ja lopeta.
2. Käynnistä agentti `luokittelija`. Odota sen raportti.
3. Käynnistä agentti `poikkeamien-etsija`. Odota sen vastaus.
4. Käynnistä agentti `raportoija` ja anna sille tehtävänannossa kohtien 2 ja 3 vastaukset
   kokonaisina.
5. Näytä käyttäjälle tallennettu raportti.

Jos jokin agentti epäonnistuu, älä tee sen työtä itse: kerro, mikä epäonnistui. Jos luokittelija
ehti muuttaa tietoja, mainitse ajon tunniste. Älä koskaan peru muutoksia ilman käyttäjän pyyntöä.
