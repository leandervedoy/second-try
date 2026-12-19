# Second Try by Vedoy

Her ligger en egen kopi av mobilappen og nettbutikken fra Kringloop Tech Market. Design, språk, logo, produktbilder, kontaktadresse og salgsregler følger Lovable-prosjektet.

## Start på Windows

Har du den ferdigbygde pakken **Second-Try.zip**, kan du pakke den ut og dobbeltklikke på **Start Second Try.cmd**. PC-en trenger Node.js 24.

Har du hentet kildekoden fra GitHub, følger du først stegene under **Utvikling** for å bygge de to visningene. Etterpå kan du bruke samme snarvei.

- [Mobilappen i nettleseren](http://127.0.0.1:4178/) har Shop, Send in, Saved og Account. Første gang får du en introduksjon på fem sider. Du finner den igjen under **Account → How Vedoy works**.
- [Nettbutikken](http://127.0.0.1:4179/) viser PC-versjonen med samme testvarer og kontoer.

Testbutikken lagrer data på denne PC-en under `%LOCALAPPDATA%\SecondTry\local-shop`. Bruk testdata her. Nyregistrerte testkontoer blir aktive med en gang. Appen sender ingen bekreftelsesmail eller betaling. Kontaktknappene åpner e-postprogrammet med den opprinnelige adressen, hei@vedoystudio.no. Automatisk bildevurdering trenger en servertilkobling. Velg tilstand manuelt i den lokale kopien.

| Lokal testkonto | E-post | Passord |
| --- | --- | --- |
| Kjøper og selger | buyer@example.com | second-try |
| Ansatt | staff@example.com | second-try-staff |

## Prøv en handel

1. Logg inn som kjøper i nettbutikken. Velg **Send in** og send inn en testvare. Du kan legge ved opptil tre bilder.
2. Logg inn som ansatt i mobilappen. Velg **Account → Staff: incoming and reserved items**. Godkjenn varen og sett prisen og selgerens andel på 30–80 prosent.
3. Registrer mottak og eventuell frakt. Legg varen ut med fastpris eller en budrunde på 1–14 dager.
4. Åpne butikken på nytt som kjøper. Reserver en fastprisvare, eller by på en vare med åpen budrunde. Etter første bud må neste bud være minst 50 kr høyere.
5. Fullfør salget som ansatt og kontroller utbetalingen. Selgerens andel av salgsprisen avrundes til hele kroner før frakt trekkes fra.

De åtte medfølgende eksempelvarene kan lagres som favoritter. Som i originalen kan de ikke reserveres eller bys på.

## Utvikling

- `expo/` inneholder mobilappen, med app-ID `no.vedoystudio.secondtry` og lenkeskjema `vedoysecondtry`. Den kan installeres ved siden av originalen.
- `src/` inneholder nettstedet og operasjonene i `src/routes/api/public/`. Databasestruktur og eksempeldata ligger i `drizzle/` og `db/`.
- `local/` inneholder de åtte eksempelbildene, en lokal testserver og tester. Den lokale serveren lytter bare på denne PC-en og er beregnet på testing.
- `expo/dist/` og `.output/` er de ferdige versjonene som brukes av snarveien. Bruk en kort lokal mappe utenfor OneDrive ved nybygging på Windows.

Kjør fra prosjektmappen med Node.js 24 og Bun 1.5.0. Bruk de låste versjonene av pakkene.

```powershell
bun install --frozen-lockfile
Set-Location expo
bun install --frozen-lockfile
bun test lib/vedoy.test.ts
npm run typecheck
Set-Location ..
npm run test -- --maxWorkers=1
node --test local/shop.test.mjs
node local/build.mjs
node local/preview.mjs
```

## Mobilbygg og ekte data

Testkontoene over hører bare til den lokale butikken. Et mobilbygg konfigurert mot den publiserte tjenesten bruker de virkelige kontoene, varene og handlingene i den tjenesten. Bruk bare appens offentlige klientinnstillinger i `expo/.env.local`. Et eksempel ligger i `expo/.env.example`. ZIP-filen inneholder ingen private nøkler, brukerdatabase eller påloggingsøkter.

Android kan bygges med Expo og Android Studio. iOS krever Xcode på Mac eller en signert skytjeneste. Appen er ikke sendt til noen appbutikk. Betaling og levering avtales som i originalen, uten en integrert kortbetaling.

På Windows bør mobilappen bygges fra en kort mappe, for eksempel `C:\st\expo`. Bruk `npx expo prebuild -p android --no-install` fra mobilmappen etter at pakkene er installert. Prosjektet forkorter mappenavn i den automatisk genererte Android-byggingen for å unngå filstifeil.

For å lage en testpakke til Android-telefoner med ARM64-prosessor kjører du denne kommandoen fra Android-mappen i PowerShell.

```powershell
.\gradlew.bat :app:assembleRelease -PreactNativeArchitectures=arm64-v8a '-Pexpo.useLegacyPackaging=true' '-Pandroid.enableMinifyInReleaseBuilds=false'
```

Innstillingen `expo.useLegacyPackaging` gjør at Android pakker ut bibliotekene ved installasjon. Det løste en oppstartsfeil i Android 14-emulatoren med ARM64-støtte. Appen vises som **Vedoy** på telefonen. Bruk en egen signeringsnøkkel før eventuell publisering.

For en separat produksjonsinstallasjon trenger serveren egne innstillinger for Supabase, en privat bildebeholder med navnet `listing-images` og en servernøkkel for automatisk bildevurdering. Testkontoene opprettes bare av den lokale testserveren.
