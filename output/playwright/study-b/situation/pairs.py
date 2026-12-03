# Side-by-side before/after pairs for the scenario-presentation captures.
#   python3 output/playwright/study-b/situation/pairs.py
import os
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
before, after, pairs = (os.path.join(HERE, d) for d in ('before', 'after', 'pairs'))
os.makedirs(pairs, exist_ok=True)
for name in sorted(os.listdir(after)):
    b, a = Image.open(os.path.join(before, name)).convert('RGB'), Image.open(os.path.join(after, name)).convert('RGB')
    canvas = Image.new('RGB', (b.width + a.width + 30, max(b.height, a.height) + 60), (255, 255, 255))
    draw = ImageDraw.Draw(canvas)
    draw.text((10, 20), f'BEFORE  {name}', fill=(0, 0, 0))
    draw.text((b.width + 40, 20), 'AFTER', fill=(0, 0, 0))
    canvas.paste(b, (0, 60)); canvas.paste(a, (b.width + 30, 60))
    canvas.save(os.path.join(pairs, name))
print(f'{len(os.listdir(after))} pairs')
