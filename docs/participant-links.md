# Nudge study: participant links

Production URL: `https://YOUR-PROJECT.vercel.app`. To regenerate for another URL: `node scripts/participant-links.mjs <url> > docs/participant-links.md`.

- One code per participant; never reuse a code. Consent A/B is assigned at random per session.
- Code **999** is reserved for deployment QA and is marked `testSession` in exports. Never give it to a participant.
- The end page only works in the same browser the participant used. Researcher export: `https://YOUR-PROJECT.vercel.app/?researcher=1`.

## Runner A: P01–P10

| Code | Study link | End page (participant’s own study file) |
| --- | --- | --- |
| P01 | https://YOUR-PROJECT.vercel.app/link-test?p=01 | https://YOUR-PROJECT.vercel.app/link-test?p=01&finish=1 |
| P02 | https://YOUR-PROJECT.vercel.app/link-test?p=02 | https://YOUR-PROJECT.vercel.app/link-test?p=02&finish=1 |
| P03 | https://YOUR-PROJECT.vercel.app/link-test?p=03 | https://YOUR-PROJECT.vercel.app/link-test?p=03&finish=1 |
| P04 | https://YOUR-PROJECT.vercel.app/link-test?p=04 | https://YOUR-PROJECT.vercel.app/link-test?p=04&finish=1 |
| P05 | https://YOUR-PROJECT.vercel.app/link-test?p=05 | https://YOUR-PROJECT.vercel.app/link-test?p=05&finish=1 |
| P06 | https://YOUR-PROJECT.vercel.app/link-test?p=06 | https://YOUR-PROJECT.vercel.app/link-test?p=06&finish=1 |
| P07 | https://YOUR-PROJECT.vercel.app/link-test?p=07 | https://YOUR-PROJECT.vercel.app/link-test?p=07&finish=1 |
| P08 | https://YOUR-PROJECT.vercel.app/link-test?p=08 | https://YOUR-PROJECT.vercel.app/link-test?p=08&finish=1 |
| P09 | https://YOUR-PROJECT.vercel.app/link-test?p=09 | https://YOUR-PROJECT.vercel.app/link-test?p=09&finish=1 |
| P10 | https://YOUR-PROJECT.vercel.app/link-test?p=10 | https://YOUR-PROJECT.vercel.app/link-test?p=10&finish=1 |

## Runner B: P11–P20

| Code | Study link | End page (participant’s own study file) |
| --- | --- | --- |
| P11 | https://YOUR-PROJECT.vercel.app/link-test?p=11 | https://YOUR-PROJECT.vercel.app/link-test?p=11&finish=1 |
| P12 | https://YOUR-PROJECT.vercel.app/link-test?p=12 | https://YOUR-PROJECT.vercel.app/link-test?p=12&finish=1 |
| P13 | https://YOUR-PROJECT.vercel.app/link-test?p=13 | https://YOUR-PROJECT.vercel.app/link-test?p=13&finish=1 |
| P14 | https://YOUR-PROJECT.vercel.app/link-test?p=14 | https://YOUR-PROJECT.vercel.app/link-test?p=14&finish=1 |
| P15 | https://YOUR-PROJECT.vercel.app/link-test?p=15 | https://YOUR-PROJECT.vercel.app/link-test?p=15&finish=1 |
| P16 | https://YOUR-PROJECT.vercel.app/link-test?p=16 | https://YOUR-PROJECT.vercel.app/link-test?p=16&finish=1 |
| P17 | https://YOUR-PROJECT.vercel.app/link-test?p=17 | https://YOUR-PROJECT.vercel.app/link-test?p=17&finish=1 |
| P18 | https://YOUR-PROJECT.vercel.app/link-test?p=18 | https://YOUR-PROJECT.vercel.app/link-test?p=18&finish=1 |
| P19 | https://YOUR-PROJECT.vercel.app/link-test?p=19 | https://YOUR-PROJECT.vercel.app/link-test?p=19&finish=1 |
| P20 | https://YOUR-PROJECT.vercel.app/link-test?p=20 | https://YOUR-PROJECT.vercel.app/link-test?p=20&finish=1 |

## Deployment QA (not a participant)

| Code | Study link | End page |
| --- | --- | --- |
| QA | https://YOUR-PROJECT.vercel.app/link-test?p=999 | https://YOUR-PROJECT.vercel.app/link-test?p=999&finish=1 |
