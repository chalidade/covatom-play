"""Vest textures (front half | back half, planar projection of the torso). Python + Pillow."""
import sys, random
from PIL import Image, ImageColor, ImageDraw, ImageFont, ImageFilter
F='/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf'
W,H=512,512   # one side; x -0.32..0.32 m, y 0.80..1.62 m
X=lambda m:(m+.32)/.64*W; Y=lambda m:(1.62-m)/.82*H
def side(base, stripe, back, big, small):
    im=Image.new('RGB',(W,H),base); d=ImageDraw.Draw(im); rnd=random.Random(4)
    for y in range(0,H,3): d.line([(0,y),(W,y)],fill=tuple(max(0,c-9) for c in im.getpixel((0,0))))
    n=Image.effect_noise((W//24,H//24),60).resize((W,H),Image.BICUBIC); im=Image.composite(Image.new('RGB',(W,H),tuple(int(c*.62) for c in ImageColor.getrgb(base))),im,n.point(lambda v:max(0,min(90,int((v-120)*1.1))))); d=ImageDraw.Draw(im)
    for y0 in (1.20,1.04):
        d.rectangle([0,Y(y0+.034),W,Y(y0-.034)],fill=stripe); d.rectangle([0,Y(y0+.020),W,Y(y0-.020)],fill='#c9ced2')
        for x in range(0,W,7): d.line([(x,Y(y0+.02)),(x+5,Y(y0-.02))],fill='#dfe4e8')
    if not back:
        for s in (-1,1): d.rectangle([X(s*.115-.026),0,X(s*.115+.026),Y(1.20)],fill=stripe); d.rectangle([X(s*.115-.014),0,X(s*.115+.014),Y(1.20)],fill='#c9ced2')
        d.rectangle([X(-.006),0,X(.006),H],fill='#2b2b2e'); d.text((X(.088),Y(1.30)),small,font=ImageFont.truetype(F,15),fill='#1d1d20',anchor='mm')
    else:
        f=ImageFont.truetype(F,84)
        while d.textlength(big,font=f)>W*.50: f=ImageFont.truetype(F,f.size-2)
        d.text((W/2,Y(1.315)),big,font=f,fill='#17171a',anchor='mm')
    m=Image.new('L',(W*2,H*2),0); q=ImageDraw.Draw(m); S=2
    pts=[(-.30,.885),(-.30,1.22),(-.205,1.29),(-.175,1.38),(-.185,1.62),(-.085,1.62)]; neck=[(-.07,1.56),(0,1.25),(.07,1.56)]
    if back: neck=[(-.075,1.62),(0,1.56),(.075,1.62)]
    poly=pts+neck+[(-x,y) for x,y in reversed(pts)]; q.polygon([(X(x)*S,Y(y)*S) for x,y in poly],fill=255)
    m=m.filter(ImageFilter.GaussianBlur(3)).resize((W,H),Image.LANCZOS); edge=m.filter(ImageFilter.MinFilter(9)); 
    im=Image.composite(im,Image.new('RGB',(W,H),stripe),edge.point(lambda v:255 if v>128 else 0)); im.putalpha(m); return im
for name,a in {'parkir':('#f0610f','#d8f020','PARKIR','JUKIR'),'parkir2':('#cfe01a','#f0610f','PARKIR','JUKIR'),'ojol':('#0c8f86','#f5a800','OJOL','OJOL'),'satgas':('#1c4fb8','#d8f020','SATGAS','PETUGAS')}.items():
    o=Image.new('RGBA',(W*2,H)); o.paste(side(a[0],a[1],False,a[2],a[3]),(0,0)); o.paste(side(a[0],a[1],True,a[2],a[3]),(W,0)); o.save(f'{sys.argv[1]}/vest-{name}.webp',quality=82)
