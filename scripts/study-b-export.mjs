// Downloads the centrally collected Study B records from the protected export endpoint, ready for scoring.
//
//   node scripts/study-b-export.mjs https://<study site> [--scope=study|qa|all] [--out=study-exports]
//   node scripts/study-b-score.mjs study-exports/nudge-study-b-central-study-<time>.json [participant files …]
//
// The export token comes from the EXPORT_TOKEN environment variable or from ~/.config/nudge-study/export-token
// (one line, readable only by you). It is sent in the Authorization header only and is never printed or saved.
// --scope=study (default) is main (public link) and pilot records with the allocated slots; qa is QA codes only; all is both. For a protected Vercel
// preview, a Protection Bypass for Automation secret can be given the same way (VERCEL_BYPASS or
// ~/.config/nudge-study/preview-bypass).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { TEST_ALLOCATIONS } from '../src/study-b/record-core.js';

const args = process.argv.slice(2);
const site = args.find(a => !a.startsWith('--'));
if (!site) { console.error('Give the study site, e.g. node scripts/study-b-export.mjs https://nudge-study-b.vercel.app'); process.exit(1); }
const base = site.replace(/\/+$/, '');
const option = name => args.find(a => a.startsWith(`--${name}=`))?.split('=')[1];
const scope = option('scope') ?? 'study';
const out = option('out') ?? 'study-exports';
const secret = (envName, file) => process.env[envName]?.trim() || (fs.existsSync(path.join(os.homedir(), '.config/nudge-study', file)) ? fs.readFileSync(path.join(os.homedir(), '.config/nudge-study', file), 'utf8').trim() : '');
const token = secret('EXPORT_TOKEN', 'export-token');
const bypass = secret('VERCEL_BYPASS', 'preview-bypass');
if (!token) { console.error('No export token: set EXPORT_TOKEN or create ~/.config/nudge-study/export-token.'); process.exit(1); }

const response = await fetch(`${base}/api/study-b-export?scope=${scope}`, { headers: { Authorization: `Bearer ${token}`, ...(bypass ? { 'x-vercel-protection-bypass': bypass } : {}) }, cache: 'no-store' });
if (!response.ok) { console.error(`HTTP ${response.status} ${(await response.text()).slice(0, 120)}`); process.exit(1); }
const text = await response.text();
fs.mkdirSync(out, { recursive: true });
const file = path.join(out, `nudge-study-b-central-${scope}-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.json`);
fs.writeFileSync(file, text);
const { records: all, allocations: issued = [], slot_cap: cap } = JSON.parse(text);
// Test allocations (record-core.js TEST_ALLOCATIONS) never count: not as slots, records or completions.
const records = all.filter(r => !TEST_ALLOCATIONS[r.participant_id]);
const allocations = issued.filter(a => !TEST_ALLOCATIONS[a.participant_id]);
const count = status => records.filter(r => r.status === status).length;
console.log(`saved ${file}`);
console.log(`${records.length} records · completed ${count('completed')} · incomplete ${count('incomplete')} · withdrawn ${count('withdrawn')} · superseded ${count('superseded')} · QA ${count('qa')}`);
if (scope !== 'qa') {
  // Recruitment progress per sequence, from the export alone (no answer key needed). "Primary" is the proposed
  // stopping-rule count: completed main participants whose attempt never saw the baseline or a tool before.
  const main = records.filter(r => r.run_type === 'main' && !r.replaced);
  const row = q => {
    const mine = main.filter(r => r.sequence === q);
    const primary = mine.filter(r => r.completed && r.eligible === true && !r.prior_baseline_seen && r.prior_exposure.length === 0).length;
    return `${q}: allocated ${allocations.filter(a => a.sequence === q).length} · in progress ${mine.filter(r => r.status === 'incomplete').length} · withdrawn ${mine.filter(r => r.status === 'withdrawn').length} · completed ${mine.filter(r => r.completed).length} · primary ${primary}${primary >= 5 ? ' ✓' : ''}`;
  };
  console.log(`public link: ${allocations.length} participant slot(s) allocated, ${issued.length - allocations.length} test excluded (cap ${cap}, counting all slots); records deleted on request: ${allocations.filter(a => a.deleted_on_request).length}`);
  for (const q of ['A1', 'A2', 'B1', 'B2']) console.log(`  ${row(q)}`);
  console.log('  primary = valid completion: completed, first clean attempt (no earlier baseline or tool); target at least 5 per sequence');
}
