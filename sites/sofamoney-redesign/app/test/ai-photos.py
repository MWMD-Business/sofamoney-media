# Picks ~26 real home photos from COCO (Flickr photos, varied licences: test use only, never commit or post them).
# Needs: pip install pyarrow pillow, and the COCO val shard:
#   curl -L -o coco.parquet https://huggingface.co/datasets/detection-datasets/coco/resolve/main/data/val-00000-of-00002-c4f2e391ee4aba11.parquet
# Run: python test/ai-photos.py coco.parquet <out-folder>
import sys, io, os, pyarrow.parquet as pq
from PIL import Image
N = "person bicycle car motorcycle airplane bus train truck boat traffic_light fire_hydrant stop_sign parking_meter bench bird cat dog horse sheep cow elephant bear zebra giraffe backpack umbrella handbag tie suitcase frisbee skis snowboard sports_ball kite baseball_bat baseball_glove skateboard surfboard tennis_racket bottle wine_glass cup fork knife spoon bowl banana apple sandwich orange broccoli carrot hot_dog pizza donut cake chair couch potted_plant bed dining_table toilet tv laptop mouse remote keyboard cell_phone microwave oven toaster sink refrigerator book clock vase scissors teddy_bear hair_drier toothbrush".split()
SELL = {1, 24, 26, 28, 30, 31, 35, 36, 37, 38, 56, 57, 62, 63, 66, 67, 68, 70, 75, 77, 78}   # sellable things, no street clocks
src, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True)
picked, items, rooms = {}, [], []
for r in pq.read_table(src).to_pylist():
    A = r['width'] * r['height']; o = r['objects']
    objs = sorted(zip(o['category'], o['area']), key=lambda x: -x[1])
    if not objs: continue
    person = max([a for c, a in objs if c == 0] or [0]) / A
    c, a = objs[0]
    if c in SELL and a / A > 0.3 and person < 0.05 and picked.get(c, 0) < 2 and len(items) < 24:
        picked[c] = picked.get(c, 0) + 1; items.append((r, N[c]))
    if {57, 62} <= {x[0] for x in objs} and person < 0.05 and len(rooms) < 4 and r['width'] >= 600: rooms.append((r, 'room'))
for i, (r, name) in enumerate(items + rooms):
    im = Image.open(io.BytesIO(r['image']['bytes'])).convert('RGB'); im.thumbnail((1280, 1280))
    im.save(f"{out}/{i + 1:02d}-{name}.jpg", quality=88)
print(len(items + rooms), 'photos in', out)
