// Usage: node pairs.mjs <beforeDir> <afterDir> <outDir> [renames.json]
// Labeled side-by-side before/after images. renames maps an after name to its before name
// (for example a replaced screen); a missing before shows a placeholder.
import { chromium } from 'playwright';
import fs from 'node:fs';
const [before, after, out, renamesFile] = process.argv.slice(2);
const renames = renamesFile ? JSON.parse(fs.readFileSync(renamesFile, 'utf8')) : {};
fs.mkdirSync(out, { recursive: true });
const uri = p => `data:image/png;base64,${fs.readFileSync(p).toString('base64')}`;
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const name of fs.readdirSync(after).filter(n => n.endsWith('.png')).sort()) {
  const beforeName = renames[name] ?? name;
  const beforePath = `${before}/${beforeName}`;
  const cell = (label, path, file) => `<figure style="margin:0;width:390px"><figcaption style="margin-bottom:12px">${label} · ${file.replace('.png', '')}</figcaption>${
    path && fs.existsSync(path) ? `<img src="${uri(path)}" style="display:block;width:390px">` : '<div style="height:200px;display:grid;place-items:center;border:2px dashed #777;color:#aaa">No capture (screen did not exist or did not scroll)</div>'}</figure>`;
  await page.setContent(`<body style="margin:0;background:#353534;font:600 20px -apple-system,sans-serif;color:#fff">
    <div style="display:flex;align-items:flex-start;gap:24px;padding:24px;width:max-content">${cell('Before', beforePath, beforeName)}${cell('After', `${after}/${name}`, name)}</div></body>`);
  await page.locator('body > div').screenshot({ path: `${out}/${name}` });
}
await browser.close();
console.log('pairs:', fs.readdirSync(out).length);
