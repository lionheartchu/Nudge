// Downloads the central study records (JSON, Summary CSV, Events CSV) from the protected export endpoint.
//
//   node scripts/study-export.mjs [https://nudge-study-a.vercel.app] [--scope=study|all] [--out=study-exports]
//
// The export token comes from the EXPORT_TOKEN environment variable or from ~/.config/nudge-study/export-token
// (one line, readable only by you). It is sent in the Authorization header only and is never printed or saved.
// --scope=study (default) is participant codes 01–20; --scope=all also includes QA code 999 (marked testSession).
// For a protected Vercel preview, a Protection Bypass for Automation secret can be given the same way
// (VERCEL_BYPASS or ~/.config/nudge-study/preview-bypass).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2);
const base = (args.find(a => !a.startsWith('--')) ?? 'https://nudge-study-a.vercel.app').replace(/\/+$/, '');
const option = name => args.find(a => a.startsWith(`--${name}=`))?.split('=')[1];
const scope = option('scope') ?? 'study';
const out = option('out') ?? 'study-exports';
const secret = (envName, file) => process.env[envName]?.trim() || (fs.existsSync(path.join(os.homedir(), '.config/nudge-study', file)) ? fs.readFileSync(path.join(os.homedir(), '.config/nudge-study', file), 'utf8').trim() : '');
const token = secret('EXPORT_TOKEN', 'export-token');
const bypass = secret('VERCEL_BYPASS', 'preview-bypass');
if (!token) { console.error('No export token: set EXPORT_TOKEN or create ~/.config/nudge-study/export-token.'); process.exit(1); }

const headers = { Authorization: `Bearer ${token}`, ...(bypass ? { 'x-vercel-protection-bypass': bypass } : {}) };
fs.mkdirSync(out, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
for (const [format, ext] of [['json', 'json'], ['summary-csv', 'summary.csv'], ['events-csv', 'events.csv']]) {
  const response = await fetch(`${base}/api/study-export?format=${format}&scope=${scope}`, { headers, cache: 'no-store' });
  if (!response.ok) { console.error(`${format}: HTTP ${response.status} ${(await response.text()).slice(0, 120)}`); process.exit(1); }
  const file = path.join(out, `nudge-central-${scope}-${stamp}.${ext}`);
  fs.writeFileSync(file, await response.text());
  console.log(`saved ${file}`);
  if (format === 'json') {
    const sessions = JSON.parse(fs.readFileSync(file, 'utf8')).sessions;
    const open = sessions.filter(s => !s.summary.closedReason);
    const codes = [...new Set(open.map(s => s.summary.participantId))].sort();
    console.log(`${sessions.length} sessions (${open.length} not replaced); codes: ${codes.join(', ') || 'none'}`);
  }
}
