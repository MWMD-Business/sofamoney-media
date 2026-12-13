# Renders simple test photos of common, labelled items for tools/scan-live-test.mjs (no people, made here).
# python3 test/render-live-photos.py
from PIL import Image, ImageDraw, ImageFilter, ImageFont
F = '/usr/share/fonts/truetype/dejavu/'
font = lambda n, s: ImageFont.truetype(F + n, s)
W, H = 1200, 900

def table(top=(205, 200, 190), wood=(120, 84, 56)):
    im = Image.new('RGB', (W, H), top); d = ImageDraw.Draw(im)
    d.rectangle([0, 520, W, H], fill=wood)
    for y in range(530, H, 26): d.line([(0, y), (W, y + 12)], fill=tuple(c - 12 for c in wood), width=3)
    return im, d

def shadow(im, box, r=20):
    sh = Image.new('L', im.size, 0); ImageDraw.Draw(sh).rounded_rectangle(box, r, fill=140)
    sh = sh.filter(ImageFilter.GaussianBlur(18)); dark = Image.new('RGB', im.size, (30, 25, 20))
    im.paste(dark, (14, 18), sh)

def save(im, name): im.filter(ImageFilter.GaussianBlur(0.8)).save(f'test/live-photos/{name}.jpg', quality=88)

# 1 calculator
im, d = table(); box = [420, 140, 780, 820]; shadow(im, box, 40)
d.rounded_rectangle(box, 40, fill=(38, 40, 46)); d.rectangle([460, 190, 740, 380], fill=(150, 170, 150))
d.text((470, 400), 'TEXAS INSTRUMENTS', font=font('DejaVuSans-Bold.ttf', 22), fill=(230, 230, 230))
d.text((470, 430), 'TI-84 Plus CE', font=font('DejaVuSans-Bold.ttf', 30), fill=(120, 200, 255))
for r in range(6):
    for c in range(5): d.rounded_rectangle([465 + c * 56, 490 + r * 52, 505 + c * 56, 525 + r * 52], 8, fill=(70, 72, 80) if r else (60, 120, 200))
save(im, '1-calculator')

# 2 hardback book
im, d = table((215, 210, 200)); box = [380, 120, 820, 800]; shadow(im, box, 6)
d.rectangle(box, fill=(28, 70, 52)); d.rectangle([380, 120, 420, 800], fill=(20, 52, 38))
d.text((445, 200), 'The Hobbit', font=font('DejaVuSerif-Bold.ttf', 52), fill=(225, 190, 90))
d.text((460, 300), 'or There and Back Again', font=font('DejaVuSerif.ttf', 26), fill=(225, 190, 90))
d.text((470, 690), 'J.R.R. TOLKIEN', font=font('DejaVuSerif-Bold.ttf', 36), fill=(225, 190, 90))
d.text((560, 745), 'HarperCollins', font=font('DejaVuSerif.ttf', 22), fill=(200, 200, 190))
d.polygon([(520, 560), (600, 430), (680, 560)], outline=(225, 190, 90), width=4)
save(im, '2-book')

# 3 boxed games console
im, d = table(); box = [300, 150, 900, 780]; shadow(im, box, 10)
d.rectangle(box, fill=(232, 30, 40)); d.rectangle([330, 330, 870, 640], fill=(245, 245, 245))
d.text((340, 190), 'Nintendo Switch', font=font('DejaVuSans-Bold.ttf', 58), fill='white')
d.text((340, 268), 'OLED Model', font=font('DejaVuSans-Bold.ttf', 40), fill='white')
d.rounded_rectangle([400, 380, 800, 600], 30, fill=(20, 20, 22)); d.rounded_rectangle([360, 380, 420, 600], 20, fill=(240, 240, 240)); d.rounded_rectangle([780, 380, 840, 600], 20, fill=(240, 240, 240))
d.text((340, 690), 'Console with White Joy-Con  ·  64 GB', font=font('DejaVuSans.ttf', 30), fill='white')
save(im, '3-console-box')

# 4 vinyl record with sleeve
im, d = table((200, 196, 188)); shadow(im, [250, 140, 830, 720], 4)
d.rectangle([250, 140, 830, 720], fill=(236, 228, 210))
d.text((290, 180), 'FLEETWOOD MAC', font=font('DejaVuSerif-Bold.ttf', 50), fill=(40, 30, 30))
d.text((290, 250), 'RUMOURS', font=font('DejaVuSerif.ttf', 46), fill=(40, 30, 30))
d.text((290, 660), 'Warner Bros. Records  ·  12" LP', font=font('DejaVuSans.ttf', 24), fill=(60, 50, 50))
d.ellipse([600, 300, 1060, 760], fill=(16, 16, 18)); [d.ellipse([600 + k, 300 + k, 1060 - k, 760 - k], outline=(34, 34, 38), width=2) for k in range(20, 180, 14)]
d.ellipse([770, 470, 890, 590], fill=(230, 200, 120)); d.text((790, 515), 'Rumours', font=font('DejaVuSans-Bold.ttf', 18), fill=(40, 30, 30))
save(im, '4-vinyl')

# 5 boxed LEGO set
im, d = table(); box = [260, 170, 940, 760]; shadow(im, box, 6)
d.rectangle(box, fill=(18, 22, 40)); d.rectangle([280, 190, 420, 270], fill=(214, 0, 0))
d.text((300, 205), 'LEGO', font=font('DejaVuSans-Bold.ttf', 44), fill='white')
d.text((450, 200), 'STAR WARS', font=font('DejaVuSans-Bold.ttf', 44), fill=(255, 220, 0))
d.text((300, 300), 'Millennium Falcon', font=font('DejaVuSans-Bold.ttf', 52), fill='white')
d.ellipse([380, 400, 820, 660], fill=(150, 150, 155)); d.ellipse([560, 480, 640, 560], fill=(90, 90, 95))
d.text((300, 690), '75257  ·  9-14  ·  1353 pcs', font=font('DejaVuSans-Bold.ttf', 34), fill='white')
save(im, '5-lego')
print('ok')
