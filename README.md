# Second Try by Vedoy

Én app for iPhone, Android og nettlesere. De samme skjermene tilpasser seg mobil, nettbrett og PC. Her kan du søke i brukte produkter, lagre favoritter, reservere, by og sende inn egne varer. Ansatte behandler innsendinger, budrunder og reservasjoner under **Account**.

## Start på Windows

Pakk ut **Second-Try.zip** og dobbeltklikk på **Start Second Try.cmd**. Du trenger Node.js 24 eller nyere. Appen åpnes på [127.0.0.1:4178](http://127.0.0.1:4178/). La vinduet stå åpent mens du bruker den.

Den lokale utgaven lagrer data på denne PC-en i `%LOCALAPPDATA%\SecondTry\local-shop`. Bruk testdata. Kontaktknappene åpner e-postprogrammet med Vedoys adresse. Velg tilstand manuelt i testbutikken. Den bruker ingen ekstern bildevurdering og sender ingen e-post eller betaling.

| Lokal testkonto | E-post | Passord |
| --- | --- | --- |
| Kjøper og selger | buyer@example.com | second-try |
| Ansatt | staff@example.com | second-try-staff |

## Legg ut butikkens egne varer

1. Logg inn som admin og velg **Account → Add product**. Du finner samme knapp under **Staff**.
2. Skriv produktnavn, velg kategori og tilstand, og legg eventuelt til et bilde og en beskrivelse.
3. Velg **Fixed price** eller **Bidding**, oppgi pris i hele kroner og velg 1–14 dager for en budrunde.
4. Kontroller prisen på knappen og bekreft. Varen vises i butikken med én gang. Butikkens egne varer oppretter ingen kundeinnsending eller utbetaling.

Den lokale butikken starter tom. Ved oppgradering fjernes bare merkede eksempelvarer og tilhørende favoritter. Ekte varer, innsendinger og kontoer beholdes på PC-en. Testkontoene fungerer bare lokalt.

## Test en handel

1. Logg inn som kjøper. Bruk **Send in** og legg ved opptil tre bilder.
2. Åpne den samme adressen i et privat vindu og logg inn som ansatt. Velg **Account → Staff: incoming and reserved items**.
3. Godkjenn varen, sett prisen og angi selgerens andel på 30–80 prosent. Registrer mottak og eventuell frakt.
4. Legg varen ut til fastpris eller med en budrunde på 1–14 dager. Gå tilbake til kjøperen og reserver varen eller legg inn bud.
5. Fullfør salget som ansatt og kontroller utbetalingen. Selgerens andel avrundes til hele kroner før frakten trekkes fra.

## Kjør fra kildekoden

Bruk Node.js 24 og Bun 1.5.0. Velg en kort mappe utenfor OneDrive for Android-bygg på Windows.

```powershell
bun install --frozen-lockfile
Set-Location expo
bun install --frozen-lockfile
Set-Location ..
npm run dev
```

`npm run dev` bygger Expo for nettleseren og starter den lokale testbutikken. Etter bygging kan du også bruke `npm run preview` eller Windows-snarveien. Se [utgivelsesveiledningen](RELEASE.md) for produksjon, signering og kontroll av innstillinger.

## Hvor ligger koden?

| Mappe | Innhold |
| --- | --- |
| `expo/app/` | Alle skjermer, navigasjon og direktelenker |
| `expo/components/` og `expo/lib/` | Felles design, handlefunksjoner og klienten for innlogging og data |
| `src/routes/api/public/` og `src/lib/` | Serveroperasjoner, tilgangskontroll og regler for handel |
| `local/` | Testbutikk, oppstart og tester |
| `scripts/` | Generering av klienten, bygging og levering av appen |
| `db/` og `drizzle/` | Opprydding i varelisten og databasestruktur |

Kjør `npm test`, `npm run typecheck` og `bun run gen:api --check` før levering. Oppdater klienten med `bun run gen:api` etter endringer i serverens operasjoner.
