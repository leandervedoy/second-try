# Second Try 1.0.0 · bygg 3

Utgivelseskandidaten bruker app-ID `no.vedoystudio.secondtry` på Android og iOS. Den samme Expo-koden brukes på alle plattformer. Grenen `codex/second-try-release` er unntatt automatisk publisering i Vercel. Ingen av kommandoene nedenfor sender inn appen til en butikk.

## Klargjør kundemiljøet

Installer avhengighetene som beskrevet i [README](README.md). Bruk bare offentlige klientinnstillinger fra samme tjeneste som mobilappen. Legg dem lokalt i `expo/.env.local` eller i byggeplattformens miljø. Eksempelverdier står i `expo/.env.example`.

| Navn | Verdi |
| --- | --- |
| `EXPO_PUBLIC_LOVABLE_API_URL` | HTTPS-adressen til den publiserte tjenesten med `/api/public/` |
| `EXPO_PUBLIC_SUPABASE_URL` | Offentlig adresse til prosjektets innlogging |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Offentlig klientnøkkel med prefikset `sb_publishable_` |
| `EXPO_PUBLIC_SITE_URL` | Valgfri bekreftet nettadresse for delte produktlenker. Bruker ellers adressen til tjenesten. |

Servernøkler, private sertifikater, testbrukere og butikkdata skal aldri inn i en offentlig app. Du trenger ingen servernøkkel for å bygge klienten mot den eksisterende tjenesten.

## Kontroll før utgivelse

```powershell
npm test
npm run typecheck
bun run gen:api --check
npm run build
npm start
```

Kundebygget bruker ekte kontoer og data. Test kjøp, bud, innsending, sletting og utbetaling i et eget testmiljø. Bruk bare lesetilgang for kontroll av den virkelige butikken.

- Kontroller at den bekreftede eierkontoen har rollen `admin` i `user_roles`. Åpne **Account → Add product** som admin i testmiljøet. Test både fastpris og budrunde med bilde. Bekreft at en vanlig kunde ser varen og blir avvist ved direkte tilgang til `/add-product` og ved oppretting gjennom API-et.
- Eldre installasjoner kan inneholde merkede eksempelvarer fra tidligere migreringer. Etter sikkerhetskopi og kontroll av at bare eksempler er merket, kan `db/seed.sql` brukes til å fjerne dem. API-et og appen skjuler dem også før opprydding.
- Kontroller e-postbekreftelse, frakt, kontaktadresse, betalingsrutiner, personvern og returvilkår før lansering. Betaling og levering avtales via e-post.
- Åpne `/policy/privacy`, `/account` og en produktlenke direkte. Kontroller sletting med en egen testkonto. Avklar lagringstid og opplysninger til butikkene med behandlingsansvarlig.
- Prøv bildevurdering, bildeopplasting, reservasjon og bud fra minst to testkontoer. Prøv den signerte versjonen på fysiske telefoner.
- Legg inn tilgjengelige nettadresser for personvern, hjelp og kontosletting, skjermbilder og eventuell testtilgang i butikkene. Bruk gjeldende produktopplysninger i `expo/store.config.json`.

## Nettleser

`npm run build:web` validerer klientinnstillingene og lager nettstedet i `dist/web`. Lever bare innholdet i den mappen. Direkte lenker til appen skal åpne `index.html`. Filene under `_expo/` og `assets/` skal serveres uendret.

Vercel bygger appen og API-et fra prosjektroten. Tjenesten under `/api/public/` må inneholde `POST /api/public/staff-listings` før denne appversjonen tas i bruk. Sett `EXPO_PUBLIC_LOVABLE_API_URL` til HTTPS-adressen der dette API-et kjører. Bygg 4 bruker `https://secondtry.vedoystudio.no`. Kontroller at domenet peker på riktig tjeneste og at serverinnstillingene under er lagt inn før lansering. Fjern eventuelle gamle Next.js-overstyringer.

For Vercel og egen Node-drift bygger `npm run build` både appen og API-et. `npm start` leverer begge på samme adresse med `HOST` og `PORT` (standard `127.0.0.1:3000`). En egen server krever `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, riktig databaseskjema, privat lager `listing-images` og `LOVABLE_API_KEY` for bildevurdering. Pek appens API-adresse på samme tjeneste. Hold serverens miljø privat.

## Drift med den eksisterende Vedøy-butikken

På Vercel bruker Second Try `SECOND_TRY_MANAGED_API=1`. Det lar den opprinnelige Lovable-tjenesten signere bilder, håndtere innsendinger, sende bildevurderinger og utføre kontosletting. Kun de navngitte operasjonene i `src/lib/managed-shop.server.ts` kan sendes til det faste domenet. Begge tjenester må bruke samme Supabase-prosjekt. Angi `SUPABASE_URL` og `SUPABASE_PUBLISHABLE_KEY` på serveren i tillegg til klientverdiene. Ved selvstendig drift uten den opprinnelige tjenesten skal denne innstillingen være av og servernøklene beskrevet over være på plass.

Pålogging og oppretting av butikkens egne varer kontrolleres mot samme brukerregister. Opprett eller bekreft eierens identitet i prosjektets brukeroversikt. Legg kun eierens bruker-ID i `user_roles` med rollen `admin`. Kontroller **Account → Add product** med eierkontoen og at en annen konto får avslag. Ingen lokal testkonto har tilgang til den publiserte butikken.

## Android

Bygg fra en kort sti på Windows, for eksempel `C:\st\expo`. Bruk JDK 17 og Android SDK. Kjør i mobilmappen med de offentlige klientinnstillingene og `EXPO_PUBLIC_LOVABLE_BUILD_KIND=store`.

```powershell
npx expo prebuild -p android --no-install
Set-Location android
.\gradlew.bat :app:assembleRelease :app:bundleRelease -PreactNativeArchitectures=arm64-v8a '-Pexpo.useLegacyPackaging=true' '-Pandroid.enableMinifyInReleaseBuilds=false' '-PsecondTryUnsigned=true'
```

Kommandoen lager usignerte pakker i `app/build/outputs/`. Signer APK med Android SDK-verktøyet `apksigner` og AAB med `jarsigner`. Bekreft identiteten på opplastingssertifikatet før første innsending. Ta en kryptert sikkerhetskopi av riktig nøkkel og passord utenfor prosjektet. Øk `versionCode` for hver ny utgivelse. APK-en er beregnet på ARM64-enheter med Android 8 eller nyere.

## iPhone og iPad

Bruk produksjonsprofilen i `expo/eas.json` eller bygg med Xcode på Mac. Legg klientinnstillingene i riktig byggemiljø og velg riktig Apple-team og signeringsprofil. Verifiser app-ID, versjon, kamerarulltilgang, personvernopplysninger og innlogging på fysisk enhet før eventuell innsending. En eksport av JavaScript alene er ingen installerbar iPhone-app.
