# Before/after pairs for this revision: every journey screen that changed, the Stop states, and the
# keyboard-focus screenshots (before only had hidden focus; after shows the same control clear of the bar).
#   python3 output/playwright/study-b/revision/pairs.py
import json, os
from PIL import Image, ImageDraw
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
before, after, pairs = (os.path.join(HERE, d) for d in ('before', 'after', 'pairs'))
os.makedirs(pairs, exist_ok=True)
changed = {}
for name in sorted(n for n in os.listdir(after) if n.endswith('.png') and os.path.exists(os.path.join(before, n))):
    b, a = Image.open(os.path.join(before, name)).convert('RGB'), Image.open(os.path.join(after, name)).convert('RGB')
    diff = int((np.abs(np.asarray(b, dtype=int) - np.asarray(a, dtype=int)).sum(axis=2) > 0).sum()) if b.size == a.size else -1
    if diff == 0: continue
    changed[name] = diff
    canvas = Image.new('RGB', (b.width + a.width + 30, max(b.height, a.height) + 60), (255, 255, 255))
    draw = ImageDraw.Draw(canvas)
    draw.text((10, 20), f'BEFORE  {name}', fill=(0, 0, 0)); draw.text((b.width + 40, 20), 'AFTER', fill=(0, 0, 0))
    canvas.paste(b, (0, 60)); canvas.paste(a, (b.width + 30, 60))
    canvas.save(os.path.join(pairs, name))
json.dump(changed, open(os.path.join(HERE, 'pixel-diff.json'), 'w'), indent=1)
print(f'{len(changed)} changed screens paired')
