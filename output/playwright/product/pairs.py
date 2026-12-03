# Before/after pairs for every product step that exists in both captures (matched by step name), plus the new
# steps on their own. Writes pairs/ and new/.
#   python3 output/playwright/product/pairs.py
import os, re, shutil
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__))
def index(d):
    out = {}
    for f in os.listdir(d):
        m = re.match(r'(\d+)-\d+-(.+)\.png$', f)
        if m: out[(m.group(1), m.group(2))] = f
    return out
before, after = index(os.path.join(HERE, 'before')), index(os.path.join(HERE, 'after'))
for sub in ('pairs', 'new'): os.makedirs(os.path.join(HERE, sub), exist_ok=True)
paired = new = 0
for key, name in sorted(after.items()):
    a = Image.open(os.path.join(HERE, 'after', name)).convert('RGB')
    if key in before:
        b = Image.open(os.path.join(HERE, 'before', before[key])).convert('RGB')
        canvas = Image.new('RGB', (b.width + a.width + 30, max(b.height, a.height) + 60), (255, 255, 255)); d = ImageDraw.Draw(canvas)
        d.text((10, 20), f'BEFORE  {key[0]} {key[1]}', fill=(0, 0, 0)); d.text((b.width + 40, 20), 'AFTER', fill=(0, 0, 0))
        canvas.paste(b, (0, 60)); canvas.paste(a, (b.width + 30, 60)); canvas.save(os.path.join(HERE, 'pairs', f'{key[0]}-{key[1]}.png')); paired += 1
    else:
        shutil.copy(os.path.join(HERE, 'after', name), os.path.join(HERE, 'new', name)); new += 1
print(f'{paired} before/after pairs, {new} new screens')
