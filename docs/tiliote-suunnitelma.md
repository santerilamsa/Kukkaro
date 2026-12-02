# Tiliotteen PDF-tuonti (S-Pankki) – suunnitelma

Haara: `feature/tiliote-tuonti`

Käyttäjä lataa S-Pankin tiliotteen PDF-tiedostona. Sovellus lukee sen, luokittelee
menot ja näyttää, mihin raha kuluu kuukausittain. (CSV-vientiä ei ole varmistettu
S-Pankista; jos sellainen löytyy, sille tehdään oma lukija samaan yhteiseen muotoon.)

## Rajaukset

- Tiliotteen tapahtumat pidetään erillään kuiteista. Niitä ei lasketa yhteen, jotta
  sama ostos ei näy kahdesti.
- Vain S-Pankki. Rakenne sallii muiden pankkien adapterit myöhemmin.
- Ei tekoälyluokittelua ensimmäisessä versiossa.
- Oikeaa tiliotetta ei koskaan lisätä repoon. Testit käyttävät keksittyä aineistoa.

## Tiedoston käsittely (kaikki selaimessa)

```
PDF → tekstirivit → pankin tunnistus → adapteri → täsmäytys → luokittelu → esikatselu → tallennus
```

| Tiedosto | Tehtävä |
|---|---|
| `src/lib/bank/pdfText.ts` | `pdfjs-dist` (ladataan vasta tarvittaessa): PDF → tekstipalat ✅ |
| `src/lib/bank/lines.ts` | tekstipalat ja sijainnit → rivit ✅ |
| `src/lib/bank/spankki.ts` | S-Pankin tiliotteen rivit → yhteinen muoto, tunnistus ja täsmäytys ✅ |
| `src/lib/bank/detect.ts` | valitsee adapterin, kun toinen pankki lisätään |
| `src/lib/bank/categorize.ts` | omat säännöt → valmiit säännöt → luokittelematon ✅ |

Täsmäytys: jos tiliotteessa on alku- ja loppusaldo, alkusaldo + tapahtumat = loppusaldo.
Muuten käyttäjälle näytetään varoitus, ettei kaikkia rivejä ehkä luettu.

```ts
type BankTransaction = {
  bookedOn: string          // kirjauspäivä, "2026-11-30"
  paidOn: string            // maksupäivä (korttiostossa ostopäivä)
  amount: number            // negatiivinen = meno
  counterparty: string
  message: string | null
  type: string | null       // pankin tapahtumalaji
  archiveId: string         // päällekkäisten tunnistukseen
  bank: 'spankki'
}
```

Tilinumeroita ja BIC-tunnuksia ei tallenneta, koska niitä ei tarvita.

## Tietokanta (uusi migraatio, ei muutoksia vanhoihin tauluihin)

| Taulu | Sisältö |
|---|---|
| `spending_categories` | nimi, laji (`expense` / `income` / `transfer`), `user_id` null = oletus |
| `bank_imports` | pankki, tuontiaika, rivejä tiedostossa, uusia rivejä |
| `bank_transactions` | tapahtuman kentät, kategoria, luokittelun lähde (sääntö / käsin), tunniste |
| `category_rules` | käyttäjän omat säännöt: hakusana → kategoria |

- RLS kaikkiin tauluihin. Testi: `supabase/tests/bank_rls.sql`.
- Migraatio: `supabase/migrations/20261202120000_bank.sql`.
- Päällekkäisyys: uniikki `(user_id, bank, archive_id)`.
- Tallennus yhtenä RPC-kutsuna (kuten `save_receipt`).
- Valmiit säännöt ovat koodissa (helppo testata), vain omat säännöt tietokannassa.

Oletuskategoriat: Ruoka, Asuminen, Liikenne, Viihde, Tilaukset, Terveys, Ostokset,
Muut menot, Tulot, Omat siirrot. Tulot ja omat siirrot eivät kuulu menoihin.

## Näkymät

Valikkoon uusi osio **Tiliote**:

- **Tuo tiliote** (`/tiliote/tuonti`): tiedoston valinta tai raahaus, esikatselu, tallennus.
- **Tilimenot** (`/tiliote`): kuukauden menot kategorioittain, tapahtumalista, kategorian
  korjaus, luokittelemattomat ensin esiin.

## Vaiheet (yksi commit per vaihe)

1. Jäsennys: PDF-tekstin poiminta, S-Pankin adapteri ja testit (keksityt tekstirivit).
2. Valmiit säännöt ja luokittelu testeineen.
3. Migraatio: taulut, RLS, tuonti-RPC ja `bankData.ts` (koodi tehty, migraatio ajettava Supabasessa).
4. Tuontisivu ja esikatselu ✅ (`pages/BankImport.tsx`, `lib/bank/preview.ts`).
5. Tilimenot-näkymä ja käsin korjaus ✅ (`pages/BankMonth.tsx`, `lib/bank/monthView.ts`), haara `feature/tilimenot`.
6. README ja E2E-testi, sitten pull request mainiin.

Oppivat säännöt ✅ (`lib/bank/rules.ts`, `components/RuleOffer.tsx`), haara `feature/oppivat-saannot`.

Myöhemmin: kuukausivertailu, toistuvat maksut, toinen pankki,
kuitin ja tapahtuman yhdistäminen.

## Huomioitavaa

- Migraatio ajetaan käsin Supabasessa. Se kohdistuu tuotantokantaan, mutta vain lisää
  uusia tauluja, joten nykyinen versio toimii ennallaan.
- CI ajetaan haaralle vasta, kun pull request on avattu.

## Avoinna

Jäsennin perustuu tiliotteesta kopioituihin riveihin. Varmistamatta:

- loppusaldon rivi ja otteen lopun yhteenvedot
- sivunvaihdon ylä- ja alatunnisteet
- (varmistettu: tuhaterotin on välilyönti, `1 234,56`)
- tuottaako `pdfjs-dist` samanlaiset rivit kuin käsin kopiointi
