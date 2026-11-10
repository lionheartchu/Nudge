// Prints the participant study links for two runners from one production URL.
// Usage: node scripts/participant-links.mjs https://YOUR-PROJECT.vercel.app > docs/participant-links.md
const base = (process.argv[2] ?? 'https://YOUR-PROJECT.vercel.app').replace(/\/+$/, '');
const code = n => String(n).padStart(2, '0');
const rows = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i)
  .map(n => `| P${code(n)} | ${base}/link-test?p=${code(n)} | ${base}/link-test?p=${code(n)}&finish=1 |`).join('\n');
const table = (title, from, to) => `## ${title}\n\n| Code | Study link | End page (participant’s own study file) |\n| --- | --- | --- |\n${rows(from, to)}\n`;
console.log(`# Nudge study: participant links

Production URL: \`${base}\`. To regenerate for another URL: \`node scripts/participant-links.mjs <url> > docs/participant-links.md\`.

- One code per participant; never reuse a code. Consent A/B is assigned at random per session.
- Code **999** is reserved for deployment QA and is marked \`testSession\` in exports. Never give it to a participant.
- The end page only works in the same browser the participant used. Researcher export: \`${base}/?researcher=1\`.

${table('Runner A: P01–P10', 1, 10)}
${table('Runner B: P11–P20', 11, 20)}
## Deployment QA (not a participant)

| Code | Study link | End page |
| --- | --- | --- |
| QA | ${base}/link-test?p=999 | ${base}/link-test?p=999&finish=1 |`);
