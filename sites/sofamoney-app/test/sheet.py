# Contact sheet of phone screenshots: python3 test/sheet.py out.jpg name1 name2 ...
import sys
from PIL import Image
out, names = sys.argv[1], sys.argv[2:]
w, h = 390, 844
ims = [Image.open(f'screens/{n}.png').convert('RGB') for n in names]
ims = [i.resize((w, int(i.height * w / i.width))).crop((0, 0, w, h)) for i in ims]
cols = min(3, len(ims)); rows = (len(ims) + cols - 1) // cols
sheet = Image.new('RGB', (cols * (w + 10) + 10, rows * (h + 10) + 10), (20, 20, 20))
for k, i in enumerate(ims): sheet.paste(i, (10 + (k % cols) * (w + 10), 10 + (k // cols) * (h + 10)))
sheet.save(out, quality=85)
