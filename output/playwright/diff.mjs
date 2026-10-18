// Pixel diff of two capture.mjs folders (threshold 0, anti-aliasing included).
// Usage: node output/playwright/diff.mjs <beforeDir> <afterDir> [diffDir]
import fs from 'node:fs';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

const [before, after, diffDir] = process.argv.slice(2);
if (diffDir) fs.mkdirSync(diffDir, { recursive: true });
const names = [...new Set([...fs.readdirSync(before), ...fs.readdirSync(after)])].filter(n => n.endsWith('.png')).sort();
let failed = 0;
for (const name of names) {
  if (!fs.existsSync(`${before}/${name}`) || !fs.existsSync(`${after}/${name}`)) {
    console.log(`MISSING  ${name}`); failed++; continue;
  }
  const a = PNG.sync.read(fs.readFileSync(`${before}/${name}`));
  const b = PNG.sync.read(fs.readFileSync(`${after}/${name}`));
  if (a.width !== b.width || a.height !== b.height) {
    console.log(`SIZE     ${name} ${a.width}x${a.height} vs ${b.width}x${b.height}`); failed++; continue;
  }
  const diff = new PNG({ width: a.width, height: a.height });
  const count = pixelmatch(a.data, b.data, diff.data, a.width, a.height, { threshold: 0, includeAA: true });
  if (count && diffDir) fs.writeFileSync(`${diffDir}/${name}`, PNG.sync.write(diff));
  console.log(`${count ? 'DIFF    ' : 'SAME    '} ${name}${count ? ` (${count} px)` : ''}`);
  if (count) failed++;
}
console.log(`\n${names.length - failed}/${names.length} identical`);
process.exit(failed ? 1 : 0);
