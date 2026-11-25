// Deletes one participant's Study B records on their request (withdrawal during the retention period).
//
//   node scripts/study-b-delete.mjs https://nudge-study-b.vercel.app B-XXXXXXXX --confirm
//
// Uses the same export token as scripts/study-b-export.mjs (EXPORT_TOKEN or ~/.config/nudge-study/export-token). The
// record store loses every attempt of that code; the slot stays counted as allocated (marked deleted_on_request).
// Then delete the code's rows from any exported copies: this lists the local files under study-exports/ that hold it.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const [site, raw] = process.argv.slice(2).filter(a => !a.startsWith('--'));
const code = String(raw ?? '').trim().toUpperCase();
if (!site || !code) { console.error('Usage: node scripts/study-b-delete.mjs https://<study site> <study code> --confirm'); process.exit(1); }
if (!process.argv.includes('--confirm')) { console.error(`This permanently deletes the records of ${code}. Run again with --confirm.`); process.exit(1); }
const secret = (envName, file) => process.env[envName]?.trim() || (fs.existsSync(path.join(os.homedir(), '.config/nudge-study', file)) ? fs.readFileSync(path.join(os.homedir(), '.config/nudge-study', file), 'utf8').trim() : '');
const token = secret('EXPORT_TOKEN', 'export-token');
const bypass = secret('VERCEL_BYPASS', 'preview-bypass');
if (!token) { console.error('No export token: set EXPORT_TOKEN or create ~/.config/nudge-study/export-token.'); process.exit(1); }
const response = await fetch(`${site.replace(/\/+$/, '')}/api/study-b-delete`, {
  method: 'POST', cache: 'no-store',
  headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(bypass && !site.includes('nudge-study-b.vercel.app') ? { 'x-vercel-protection-bypass': bypass } : {}) },
  body: JSON.stringify({ participant_id: code }),
});
const reply = await response.json().catch(() => ({}));
if (!response.ok) { console.error(`HTTP ${response.status} ${reply.error ?? ''}`); process.exit(1); }
console.log(`${reply.participant_id}: ${reply.records_deleted} record(s) deleted from the study store${reply.slot ? ` (slot ${reply.slot} stays counted as allocated, marked deleted on request)` : ''}.`);
const dir = 'study-exports';
const copies = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => fs.readFileSync(path.join(dir, f), 'utf8').includes(code)) : [];
console.log(copies.length ? `Exported copies that still hold ${code} (delete them or export again): ${copies.join(', ')}` : `No local copies under ${dir}/ hold ${code}. Check any other place exports were saved or shared.`);
