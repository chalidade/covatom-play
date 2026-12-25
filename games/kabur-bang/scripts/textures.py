"""Poly Haven / ambientCG scans (CC0) -> small WebP sets in public/t, plus drawn signs and skies.
   python3 scripts/textures.py <folder with the downloaded sources>"""
import sys, os, random
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageOps
S = sys.argv[1]; O = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 't'); os.makedirs(O, exist_ok=True)
F = lambda s, w='Bold': ImageFont.truetype(f'/usr/share/fonts/truetype/google-fonts/Poppins-{w}.ttf', s)
def sv(im, n, q=78): im.save(f'{O}/{n}.webp', quality=q, method=6)
def ph(repo, t, n, c=512, k=512, fn=None):
    p = f'{S}/polyhaven-textures-{repo}/{t}/1k/{t}_'; im = Image.open(p+'diff_1k.jpg').convert('RGB'); im = fn(im) if fn else im
    sv(im.resize((c, c), Image.LANCZOS), n+'_c'); sv(Image.open(p+'nor_gl_1k.jpg').convert('RGB').resize((k, k), Image.LANCZOS), n+'_n', 84); sv(Image.open(p+'arm_1k.jpg').convert('RGB').resize((256, 256), Image.LANCZOS), n+'_a', 76)
def grey(im):
    l = ImageOps.autocontrast(ImageOps.grayscale(im), cutoff=1); return Image.merge('RGB', [l.point(lambda v, o=o: int(max(0, min(255, 62+v*.55+o)))) for o in (6, 3, 0)])
def neutral(im): a = np.asarray(im).astype(np.float32); m = a.reshape(-1, 3).mean(0); return Image.fromarray(np.clip(a/m*205, 0, 255).astype(np.uint8))
ph('brick-and-block-4', 'worn_patterned_pavers', 'pave', 1024, 1024, grey)
ph('brick-and-block-4', 'red_bricks_04', 'brick'); ph('concrete', 'concrete_floor_worn_001', 'conc', fn=neutral); ph('concrete-2', 'painted_plaster_wall', 'plas', fn=neutral); ph('concrete-4', 'worn_plaster_wall', 'worn')
ph('metal', 'corrugated_iron', 'zinc'); ph('metal', 'rusty_corrugated_iron', 'rust'); ph('metal', 'painted_metal_shutter', 'shut', fn=neutral); ph('ceramic', 'interior_tiles', 'tile', fn=neutral); ph('ceramic', 'clay_roof_tiles_02', 'roof'); ph('wood', 'brown_planks_03', 'wood')
d = f'{S}/ambientcg-materials-road-2/Road014A/1K-JPG/Road014A_1K-JPG_'
sv(Image.open(d+'Color.jpg').convert('RGB').resize((1024, 1024)), 'road_c'); sv(Image.open(d+'NormalGL.jpg').convert('RGB').resize((1024, 1024)), 'road_n', 82); r = Image.open(d+'Roughness.jpg').convert('L').resize((256, 256)); sv(Image.merge('RGB', (Image.new('L', r.size, 255), r, Image.new('L', r.size, 0))), 'road_a')
# skies: 256x128 HDR for lighting + a tone-mapped picture for the background
for n, f, e in (('siang', 'kloofendal_48d_partly_cloudy_puresky', .62), ('sore', 'qwantani_late_afternoon_puresky', .55), ('malam', 'qwantani_dusk_2_puresky', .42)):
    h = cv2.imread(f'{S}/polyhaven-hdris-pure-skies/{f}/{f}_2k.hdr', cv2.IMREAD_ANYDEPTH | cv2.IMREAD_COLOR).astype(np.float32); y, x = np.unravel_index(cv2.GaussianBlur(h.sum(2), (0, 0), 5).argmax(), h.shape[:2]); print(n, h.shape, 'sun u,v', round(x/h.shape[1], 3), round(y/h.shape[0], 3), 'mean', h.mean())
    if n == 'malam': h *= np.array([.62, .42, .34], np.float32)*.9
    cv2.imwrite(f'{O}/{n}.hdr', np.minimum(cv2.resize(h, (256, 128), interpolation=cv2.INTER_AREA), 12))
    t = h*e; t = (t*(2.51*t+.03))/(t*(2.43*t+.59)+.14); t = np.clip(t, 0, 1)**(1/2.2); g = cv2.resize(t, (2048, 1024), interpolation=cv2.INTER_AREA); g[560:] = g[560]; sv(Image.fromarray((g[..., ::-1]*255).astype(np.uint8)), 'sky_'+n, 80)
# product shelf (invented packaging)
rnd = random.Random(7); W, H = 1024, 512; im = Image.new('RGB', (W, H), '#d9d4c8'); d = ImageDraw.Draw(im)
NM = ['KRIUK', 'SEGAR', 'MANIS', 'WANGI', 'GURIH', 'HEPI', 'JOSS', 'SIP', 'MANTAP', 'CERIA', 'ENAK', 'KOPI', 'TEH', 'SUSU', 'MIE']; COL = ['#c8171d', '#e8a30c', '#1d59a8', '#0f8a45', '#e4570f', '#7a2a8f', '#d43d80', '#17929b', '#f2efe6', '#5a3520']
for r in range(4):
    y0 = r*128; d.rectangle([0, y0, W, y0+128], fill='#3c3a38'); x = 2
    while x < W-14:
        w = rnd.randint(22, 46); h = rnd.randint(66, 104); n = rnd.randint(2, 4); c = rnd.choice(COL); c2 = rnd.choice(COL); t = rnd.choice(NM); k = rnd.random()
        for i in range(n):
            if x+w > W: break
            b = y0+116
            if k < .3: d.rounded_rectangle([x+3, b-h+12, x+w-3, b], 6, fill=c); d.rectangle([x+w*.32, b-h, x+w*.68, b-h+14], fill=c2); d.rectangle([x+3, b-h*.62, x+w-3, b-h*.3], fill='#f4f1e8')
            else: d.rounded_rectangle([x+1, b-h, x+w-1, b], 3, fill=c); d.ellipse([x+4, b-h*.75, x+w-4, b-h*.75+(w-8)], fill=c2)
            d.text((x+w/2, b-h*.46), t[:4] if w < 32 else t, font=F(max(8, int(w/3.4))), fill='#fff' if k >= .3 else '#222', anchor='mm'); d.line([(x+3, b-h+4), (x+3, b-2)], fill='#ffffff'); x += w+1
        x += rnd.choice([0, 0, 3])
    d.rectangle([0, y0+116, W, y0+128], fill='#f1ede2')
    for x in range(10, W, 58): d.rectangle([x, y0+118, x+26, y0+126], fill='#f7d417')
sv(im.filter(ImageFilter.GaussianBlur(.6)), 'shelf', 80)
def sign(n, w, h, bg, fn): im = Image.new('RGB', (w, h), bg); fn(im, ImageDraw.Draw(im)); sv(im, n, 86)
def grime(im):
    q = Image.effect_noise((im.width//10, im.height//10), 50).resize(im.size, Image.BICUBIC); im.paste(Image.blend(im, Image.new('RGB', im.size, '#4a4034'), .35), mask=q.point(lambda v: max(0, min(255, int((v-150)*2.2)))))
def s1(im, d):
    d.rectangle([0, 0, 1024, 22], fill='#ffd21a'); d.rectangle([0, 170, 1024, 192], fill='#ffd21a'); d.text((560, 96), 'CERIA MART', font=F(112), fill='#fff', anchor='mm'); d.ellipse([72, 46, 172, 146], fill='#ffd21a'); d.arc([94, 66, 150, 128], 20, 160, fill='#5b2aa0', width=10); d.ellipse([100, 78, 110, 90], fill='#5b2aa0'); d.ellipse([134, 78, 144, 90], fill='#5b2aa0')
sign('s_mart', 1024, 192, '#5b2aa0', s1)
def s2(im, d): d.rectangle([0, 0, 1024, 14], fill='#c31a1a'); d.rectangle([0, 178, 1024, 192], fill='#c31a1a'); d.text((512, 72), 'WARUNG BU TINI', font=F(82), fill='#c31a1a', anchor='mm'); d.text((512, 142), 'KOPI  ·  MIE REBUS  ·  ES TEH  ·  GORENGAN', font=F(32, 'Bold'), fill='#1b3f8f', anchor='mm'); grime(im)
sign('s_warung', 1024, 192, '#f6df3a', s2)
def s3(im, d): d.text((512, 82), 'kopi senja', font=F(96, 'Medium'), fill='#f3e6cf', anchor='mm'); d.text((512, 160), 'COFFEE  &  CERITA', font=F(24, 'Medium'), fill='#c8a878', anchor='mm')
sign('s_kafe', 1024, 192, '#1e1a17', s3)
def s4(im, d): d.text((256, 58), 'ATM', font=F(92), fill='#fff', anchor='mm'); d.rectangle([0, 112, 512, 128], fill='#ffd21a')
sign('s_atm', 512, 128, '#0d4aa3', s4)
for i, (bg, t, u, fg) in enumerate((('#b31217', 'BENGKEL JAYA', 'Ganti Oli · Tambal Ban', '#fff'), ('#0f7a3d', 'APOTEK SEHAT', 'Obat & Vitamin', '#fff'), ('#f3f0e6', 'FOTOCOPY 24', 'Print · Jilid · ATK', '#1d3f94'), ('#1a1a1c', 'BARBER BANG JAGO', 'Rapi dulu, baru kabur', '#ffd21a'), ('#ef6a10', 'PULSA & TOKEN', 'Isi ulang cepat', '#fff'))):
    def f(im, d, t=t, u=u, fg=fg): d.text((384, 76), t, font=F(72 if len(t) < 13 else 58), fill=fg, anchor='mm'); d.text((384, 142), u, font=F(34, 'Medium'), fill=fg, anchor='mm'); grime(im)
    sign(f's_ruko{i}', 768, 192, bg, f)
def s5(im, d): d.rounded_rectangle([10, 10, 374, 502], 22, outline='#fff', width=8); d.text((192, 150), 'P', font=F(210), fill='#fff', anchor='mm'); d.text((192, 330), 'PARKIR', font=F(70), fill='#fff', anchor='mm'); d.text((192, 418), 'GRATIS', font=F(82), fill='#ffd21a', anchor='mm')
sign('s_gratis', 384, 512, '#0b55b5', s5)
sc = Image.new('RGB', (256, 256), '#0b2f6e'); d = ImageDraw.Draw(sc); d.rectangle([0, 0, 256, 44], fill='#1f63c9'); d.text((128, 22), 'SILAKAN PILIH', font=F(20), fill='#fff', anchor='mm')
for i, t in enumerate(['50.000', '100.000', '200.000', '500.000', '2.000 ?', 'SALDO']): x, y = 14+(i % 2)*120, 60+(i//2)*62; d.rounded_rectangle([x, y, x+108, y+48], 6, fill='#e9eef7'); d.text((x+54, y+24), t, font=F(15), fill='#112233', anchor='mm')
sv(sc, 's_screen')
sa = Image.new('RGB', (512, 256), '#2a211b'); d = ImageDraw.Draw(sa); rnd = random.Random(3)
for i in range(16):
    c = rnd.choice(COL)
    for j in range(6): d.rectangle([i*32+2, j*42+3, i*32+30, j*42+41], fill=c); d.rectangle([i*32+5, j*42+13, i*32+27, j*42+26], fill='#f4efe0'); d.text((i*32+16, j*42+20), 'KOPI' if i % 3 else 'SUSU', font=F(9), fill='#222', anchor='mm'); d.line([(i*32+2, j*42+3), (i*32+30, j*42+3)], fill='#888888')
sv(sa, 'sachet')
for i, p in enumerate(('/tmp/tree1.png', '/tmp/tree2.png')):
    if os.path.exists(p):
        im = Image.open(p).convert('RGBA'); a = np.asarray(im).astype(np.float32); al = a[..., 3:]/255; k = (13, 13); blur = cv2.GaussianBlur(a[..., :3]*al, k, 0)/np.maximum(cv2.GaussianBlur(al, k, 0)[..., None] if al.ndim == 2 else cv2.GaussianBlur(al, k, 0).reshape(al.shape), 1e-3)
        rgb = np.where(al > .5, a[..., :3], np.clip(blur, 0, 255)); Image.fromarray(np.dstack([rgb, a[..., 3]]).astype(np.uint8)).resize((512, 512), Image.LANCZOS).save(f'{O}/tree{i}.webp', quality=80, method=6)
def s7(im, d): d.rectangle([0, 0, 1024, 14], fill='#c31a1a'); d.text((512, 72), 'PASAR KAGET', font=F(92), fill='#c31a1a', anchor='mm'); d.text((512, 148), 'SAYUR  ·  BUAH  ·  BUMBU', font=F(34), fill='#1b3f8f', anchor='mm'); grime(im)
sign('s_pasar', 1024, 192, '#f3efe0', s7)
def s8(im, d): d.text((256, 50), 'BAKSO', font=F(88), fill='#fff', anchor='mm'); d.text((256, 108), 'PAK KUMIS', font=F(26), fill='#ffd21a', anchor='mm')
sign('s_bakso', 512, 128, '#b31217', s8)
def s9(im, d): d.rectangle([10, 10, 374, 214], outline='#15161a', width=5); d.text((192, 60), 'KARCIS', font=F(62), fill='#15161a', anchor='mm'); d.text((192, 122), 'RESMI', font=F(48), fill='#b31217', anchor='mm'); d.text((192, 180), 'SUDAH BAYAR', font=F(30), fill='#15161a', anchor='mm')
sign('s_karcis', 384, 224, '#ffd21a', s9)
