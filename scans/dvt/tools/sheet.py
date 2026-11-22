# © 2026 POCUS Bedside Simulator contributors. SPDX-License-Identifier: AGPL-3.0-or-later
import json, sys, base64
from PIL import Image, ImageDraw
# sheet.py — paste the tiles of tte-sheet.js into one PNG. Usage: python3 tools/sheet.py in.json out.png [cols] [tile px]
data = json.load(open(sys.argv[1])); cols = int(sys.argv[3]) if len(sys.argv)>3 else 4
S = int(sys.argv[4]) if len(sys.argv)>4 else 360; tiles=[]
for d in data:
    im = Image.frombytes('RGBA', (d['W'], d['H']), base64.b64decode(d['img']))
    bg = Image.new('RGB', (d['W'], d['H']), (30,30,40)); bg.paste(im, mask=im.split()[3])
    sc = S / max(d['W'], d['H']); bg = bg.resize((int(d['W']*sc), int(d['H']*sc)))
    t = Image.new('RGB', (S, S+18), (30,30,40)); t.paste(bg, ((S-bg.width)//2, 18))
    dr = ImageDraw.Draw(t); dr.text((4,3), d['name'], fill=(255,220,120))
    yTop = d.get('yTop', 0)
    for l in d['labels']:
        x = (l['x'] + d['W']*d['px']/2)/d['px']*sc + (S-bg.width)//2; y = (l['y'] - yTop)/d['px']*sc + 18
        dr.text((x-8, y-5), l['name'], fill=(120,220,255))
    # depth ticks every cm down the left edge
    R = d.get('R', 0)
    for cm in range(0, int(d.get('D', 0)//10)+1):
        y = (R + cm*10 - yTop)/d['px']*sc + 18
        if 18 <= y <= S+18: dr.line((2, y, 8 if cm % 5 else 14, y), fill=(140,140,150))
    tiles.append(t)
rows = (len(tiles)+cols-1)//cols
sheet = Image.new('RGB', (cols*S, rows*(S+18)), (0,0,0))
for i,t in enumerate(tiles): sheet.paste(t, ((i%cols)*S, (i//cols)*(S+18)))
sheet.save(sys.argv[2]); print('ok', sheet.size)
