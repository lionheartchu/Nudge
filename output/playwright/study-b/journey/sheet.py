# Contact sheets of a journey capture: one image per width and code, every screen in flow order.
#   python3 output/playwright/study-b/journey/sheet.py <captureDir> [columns]
import os, sys
from PIL import Image, ImageDraw

src = sys.argv[1]; cols = int(sys.argv[2]) if len(sys.argv) > 2 else 4
out = os.path.join(src, 'sheets'); os.makedirs(out, exist_ok=True)
groups = {}
for name in sorted(f for f in os.listdir(src) if f.endswith('.png')):
    w, code = name.split('-')[:2]
    groups.setdefault(f'{w}-{code}', []).append(name)
for key, names in groups.items():
    first = Image.open(os.path.join(src, names[0]))
    scale = 0.42 if first.width > 600 else 0.6
    tw, th = int(first.width * scale), int(first.height * scale)
    rows = (len(names) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * (tw + 16) + 16, rows * (th + 40) + 16), (236, 236, 232))
    draw = ImageDraw.Draw(sheet)
    for i, name in enumerate(names):
        x, y = 16 + (i % cols) * (tw + 16), 16 + (i // cols) * (th + 40)
        sheet.paste(Image.open(os.path.join(src, name)).convert('RGB').resize((tw, th)), (x, y + 22))
        draw.text((x, y + 4), name.split('-', 2)[2][:-4], fill=(0, 0, 0))
    sheet.save(os.path.join(out, f'{key}.png'))
    print(os.path.join(out, f'{key}.png'), sheet.size)
