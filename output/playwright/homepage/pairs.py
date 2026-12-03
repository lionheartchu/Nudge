# Before/after pairs of the homepage: the first viewport and the full page, at each width.
#   python3 output/playwright/homepage/pairs.py
import os
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__))
os.makedirs(os.path.join(HERE, 'pairs'), exist_ok=True)
for name in sorted(os.listdir(os.path.join(HERE, 'after'))):
    if not name.endswith('.png') or not os.path.exists(os.path.join(HERE, 'before', name)): continue
    b, a = (Image.open(os.path.join(HERE, d, name)).convert('RGB') for d in ('before', 'after'))
    canvas = Image.new('RGB', (b.width + a.width + 30, max(b.height, a.height) + 60), (255, 255, 255)); d = ImageDraw.Draw(canvas)
    d.text((10, 20), f'BEFORE  {name}', fill=(0, 0, 0)); d.text((b.width + 40, 20), 'AFTER', fill=(0, 0, 0))
    canvas.paste(b, (0, 60)); canvas.paste(a, (b.width + 30, 60)); canvas.save(os.path.join(HERE, 'pairs', name))
print(len(os.listdir(os.path.join(HERE, 'pairs'))), 'pairs')
