// node pairs2.mjs <beforeDir> <afterDir> <outDir>: labelled side-by-side pairs; desktop shots at 720px each.
import fs from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT_PATH);
const [before, after, out] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const uri = p => `data:image/png;base64,${fs.readFileSync(p).toString('base64')}`;
const b = await chromium.launch({ channel: 'chrome' });
const page = await b.newPage({ deviceScaleFactor: 1 });
for (const name of fs.readdirSync(after).filter(n => n.endsWith('.png')).sort()) {
  const width = Math.min(720, Number(name.split('-')[0]));
  const cell = (label, p) => `<figure style="margin:0;width:${width}px"><figcaption style="margin-bottom:10px">${label} · ${name.replace('.png', '')}</figcaption>${fs.existsSync(p) ? `<img src="${uri(p)}" style="display:block;width:${width}px">` : '<div style="height:160px;display:grid;place-items:center;border:2px dashed #777;color:#aaa">No capture</div>'}</figure>`;
  await page.setContent(`<body style="margin:0;background:#353534;font:600 18px -apple-system,sans-serif;color:#fff"><div style="display:flex;align-items:flex-start;gap:24px;padding:24px;width:max-content">${cell('Before', `${before}/${name}`)}${cell('After', `${after}/${name}`)}</div></body>`);
  await page.locator('body > div').screenshot({ path: `${out}/${name}` });
}
await b.close();
console.log('pairs:', fs.readdirSync(out).length);
