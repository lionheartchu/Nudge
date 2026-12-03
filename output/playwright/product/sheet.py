# Contact sheets of a product capture: one image per width, every screen in journey order.
#   python3 output/playwright/product/sheet.py <captureDir> [columns]
import os, sys
from PIL import Image, ImageDraw
src = sys.argv[1]; cols = int(sys.argv[2]) if len(sys.argv) > 2 else 4
out = os.path.join(src, 'sheets'); os.makedirs(out, exist_ok=True)
groups = {}
for name in sorted(f for f in os.listdir(src) if f.endswith('.png')):
    groups.setdefault(name.split('-')[0], []).append(name)
for w, names in groups.items():
    first = Image.open(os.path.join(src, names[0])); scale = 0.42 if first.width > 600 else 0.6
    tw, th = int(first.width * scale), int(first.height * scale)
    rows = (len(names) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * (tw + 16) + 16, rows * (th + 40) + 16), (236, 236, 232)); d = ImageDraw.Draw(sheet)
    for i, name in enumerate(names):
        x, y = 16 + (i % cols) * (tw + 16), 16 + (i // cols) * (th + 40)
        sheet.paste(Image.open(os.path.join(src, name)).convert('RGB').resize((tw, th)), (x, y + 22)); d.text((x, y + 4), name.split('-', 1)[1][:-4], fill=(0, 0, 0))
    sheet.save(os.path.join(out, f'{w}.png')); print(os.path.join(out, f'{w}.png'), sheet.size)
