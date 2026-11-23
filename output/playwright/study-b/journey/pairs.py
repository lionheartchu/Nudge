# Before/after pairs for every screen of the journey capture (same names in before/ and after/).
#   python3 output/playwright/study-b/journey/pairs.py
import os
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
before, after, pairs = (os.path.join(HERE, d) for d in ('before', 'after', 'pairs'))
os.makedirs(pairs, exist_ok=True)
names = sorted(n for n in os.listdir(after) if n.endswith('.png') and os.path.exists(os.path.join(before, n)))
for name in names:
    b, a = Image.open(os.path.join(before, name)).convert('RGB'), Image.open(os.path.join(after, name)).convert('RGB')
    canvas = Image.new('RGB', (b.width + a.width + 30, max(b.height, a.height) + 60), (255, 255, 255))
    draw = ImageDraw.Draw(canvas)
    draw.text((10, 20), f'BEFORE  {name}', fill=(0, 0, 0)); draw.text((b.width + 40, 20), 'AFTER', fill=(0, 0, 0))
    canvas.paste(b, (0, 60)); canvas.paste(a, (b.width + 30, 60))
    canvas.save(os.path.join(pairs, name))
print(f'{len(names)} pairs')
