import json, sys, base64
from PIL import Image, ImageDraw
data = json.load(open(sys.argv[1])); cols = int(sys.argv[3]) if len(sys.argv)>3 else 4
S = 300; tiles=[]
for d in data:
    im = Image.frombytes('RGBA', (d['W'], d['H']), base64.b64decode(d['img']))
    bg = Image.new('RGB', (d['W'], d['H']), (30,30,40)); bg.paste(im, mask=im.split()[3])
    sc = S / max(d['W'], d['H']); bg = bg.resize((int(d['W']*sc), int(d['H']*sc)))
    t = Image.new('RGB', (S, S+18), (30,30,40)); t.paste(bg, ((S-bg.width)//2, 18))
    dr = ImageDraw.Draw(t); dr.text((4,3), d['name'], fill=(255,220,120))
    for l in d['labels']:
        x = (l['x'] + d['W']*d['px']/2)/d['px']*sc + (S-bg.width)//2; y = l['y']/d['px']*sc + 18
        dr.text((x-8, y-5), l['name'], fill=(120,220,255))
    tiles.append(t)
rows = (len(tiles)+cols-1)//cols
sheet = Image.new('RGB', (cols*S, rows*(S+18)), (0,0,0))
for i,t in enumerate(tiles): sheet.paste(t, ((i%cols)*S, (i//cols)*(S+18)))
sheet.save(sys.argv[2]); print('ok', sheet.size)
