// Downloads the centrally collected Study B records from the protected export endpoint, ready for scoring.
//
//   node scripts/study-b-export.mjs [https://nudge-study.vercel.app] [--scope=study|all] [--out=study-exports]
//   node scripts/study-b-score.mjs study-exports/nudge-study-b-central-study-<time>.json [participant files …]
//
// The export token comes from the EXPORT_TOKEN environment variable or from ~/.config/nudge-study/export-token
// (one line, readable only by you). It is sent in the Authorization header only and is never printed or saved.
// --scope=study (default) is pilot and main codes; --scope=all also includes QA codes. For a protected Vercel
// preview, a Protection Bypass for Automation secret can be given the same way (VERCEL_BYPASS or
// ~/.config/nudge-study/preview-bypass).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2);
const base = (args.find(a => !a.startsWith('--')) ?? 'https://nudge-study.vercel.app').replace(/\/+$/, '');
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
const { records } = JSON.parse(text);
const current = records.filter(r => !r.replaced);
const done = current.filter(r => r.completed).map(r => r.participant_id).sort();
const open = current.filter(r => !r.completed).map(r => `${r.participant_id} (${r.stopped ? 'stopped' : 'at'} ${r.stage})`).sort();
console.log(`saved ${file}`);
console.log(`${records.length} records · completed: ${done.join(', ') || 'none'} · not completed: ${open.join(', ') || 'none'}`);
