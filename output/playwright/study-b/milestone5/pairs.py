# Side-by-side before/after pairs and pixel counts for the Milestone 5 captures.
#   python3 output/playwright/study-b/milestone5/pairs.py
import json, os
from PIL import Image, ImageDraw
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
before, after, pairs = (os.path.join(HERE, d) for d in ('before', 'after', 'pairs'))
os.makedirs(pairs, exist_ok=True)
diff = {}
for name in sorted(os.listdir(after)):
    b, a = Image.open(os.path.join(before, name)).convert('RGB'), Image.open(os.path.join(after, name)).convert('RGB')
    diff[name] = int((np.abs(np.asarray(b, dtype=int) - np.asarray(a, dtype=int)).sum(axis=2) > 0).sum()) if b.size == a.size else None
    w, h = a.size
    canvas = Image.new('RGB', (w * 2 + 30, h + 60), (255, 255, 255))
    draw = ImageDraw.Draw(canvas)
    draw.text((10, 20), f'BEFORE  {name}', fill=(0, 0, 0))
    draw.text((w + 40, 20), 'AFTER', fill=(0, 0, 0))
    canvas.paste(b, (0, 60)); canvas.paste(a, (w + 30, 60))
    canvas.save(os.path.join(pairs, name))
json.dump(diff, open(os.path.join(HERE, 'pixel-diff.json'), 'w'), indent=1)
print(json.dumps(diff, indent=1))
