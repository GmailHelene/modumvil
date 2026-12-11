# Brøkmester

Mobilspill (PWA) i brøk til prøven. Oppgavene er laget etter arkene fra skolen: figurer, pluss og minus med lik og ulik nevner, forkorte, utvide, blandet tall og uekte brøk, og brøk i hverdagen. De fleste svarene skal skrives, ikke velges.

## Temaer og oppgavetyper
- **Brøk og figurer:** fargelegg en brøk, les av en figur, velg riktig figur.
- **Lik nevner:** pluss og minus.
- **Forkorte:** til enklest form, forkort med et tall, finn lik brøk.
- **Utvide:** utvid med et tall, skriv med ny nevner, finn lik brøk.
- **Ulik nevner:** pluss og minus, finn fellesnevner, gjør om til fellesnevner.
- **Blandet tall og uekte brøk:** begge veier.
- **Regn med blandede tall:** pluss og minus, med låning på nivå 3.
- **Brøk i hverdagen:** 3/4 liter til dL, kg til g, time til minutter, brøk som desimaltall, brøk av et antall.

Hvert tema har tre nivåer. Nivået går opp av seg selv når svarene sitter, og ned igjen hvis det blir mange feil. Et tema er mestret ved 80 %.

## Moduser
- **Øv:** 12 oppgaver. Svarer du feil, kommer en lignende oppgave litt senere i runden. Alle svar har utregning steg for steg.
- **Prøve:** 16 oppgaver fra alle temaer, uten hjelp og uten svar underveis. Resultatet kommer til slutt.
- **Mine feil:** oppgaver du har bommet på, pluss en ny variant av hver.
- **Arket:** de samme oppgavene som står på arkene fra skolen.
- **Arkade:** Brøkjakt (sant eller usant på tid), Pizzabakeren (lag pizza etter bestilling) og Regnestafett (regn så mange du rekker).
- Regler med huskeregler per tema, merker, ranger og fargetemaer.

Riktig verdi i feil form (for eksempel 4/8 når det står «forkort så langt du kan») gir et nytt forsøk i øving med beskjed om hva som mangler. På prøven teller det som feil, akkurat som hos læreren.

## Personvern
Fremgangen lagres bare i `localStorage` på enheten. Ingen innlogging, ingen sporing, ingen eksterne kall, ingen navn. Arkene fra skolen er ikke lagt ved, bare oppgavene.

## Teknisk
- Ren HTML/CSS/JS (ES-moduler), ingen byggesteg og ingen avhengigheter.
- Offline via service worker. Bump `VERSION` i `sw.js` ved hver endring, ellers får mobilen den gamle versjonen.

## Publisering
Last opp innholdet i mappa til `www/brok/` på webhotellet med Cyberduck, inkludert `.htaccess`. `tests/` trengs ikke på serveren. Åpne https://helene.cloud/brok/ og legg den til på hjemskjermen.

## Tester
`node --test tests/*.test.mjs`
