"""Icon, splash, store shots and portal cover, rendered by the game itself."""
from play import run
from p3auto import AUTO
from PIL import Image, ImageDraw, ImageFont, ImageChops
import numpy as np, os
G=os.path.dirname(os.path.abspath(__file__))+'/..'; FT=G+'/dev/bc.ttf'
def icon(pg):
    pg.evaluate('K.step(3)'); pg.evaluate('''()=>{document.getElementById('ui').style.display='none';const g=K.game,s=g.scene,p=g.pool[0];for(const c of s.children)if(!c.isLight&&c!==p.root)c.visible=false;s.fog.near=900;s.fog.far=1000;p.root.visible=true;p.root.position.set(0,0,0);p.root.rotation.y=0;p.play('talk',0,1,.9);p.mood=-1;p.talk=0;const c=g.camera;p.look=c.position;c.position.set(.34,1.62,1.62);for(let i=0;i<50;i++)p.update(1/60);s.environmentIntensity=.9;g.street.sun.position.set(2.5,4,5);g.street.sun.target.position.set(0,1,0);c.fov=19;c.aspect=1;c.lookAt(.015,1.60,0);c.updateProjectionMatrix()}''')
    for n,c in (('b','#000000'),('w','#ffffff')): pg.evaluate("c=>{K.renderer.setClearColor(c,1);K.game.scene.background=null;K.renderer.render(K.game.scene,K.game.camera)}",c); pg.screenshot(path=f'/tmp/i{n}.png')
run(icon,1024,1024,'http://localhost:5199/?step=1')
b,w=[np.asarray(Image.open(f'/tmp/i{n}.png').convert('RGB')).astype(np.float32) for n in 'bw']; a=1-np.clip((w-b).mean(2)/255,0,1); rgb=np.clip(b/np.maximum(a[...,None],1e-3),0,255); fg=Image.fromarray(np.dstack([rgb,a*255]).astype(np.uint8)); fg=fg.crop(fg.getbbox()); 
Y='#ffd21a'
def comp(size,scale,bg,oy=0):
    o=Image.new('RGBA',(size,size),bg); k=scale*size/fg.width; f=fg.resize((int(fg.width*k),int(fg.height*k)),Image.LANCZOS); o.alpha_composite(f.crop((0,0,f.width,min(f.height,size-int(oy*size)))),((size-f.width)//2,int(oy*size))); return o
full=comp(1024,1.02,Y,.07); full.convert('RGB').save(f'{G}/resources/icon.png'); comp(1024,1.02,(0,0,0,0),.21).save(f'{G}/resources/icon-foreground.png'); Image.new('RGB',(1024,1024),Y).save(f'{G}/resources/icon-background.png')
for s in (192,512): full.convert('RGB').resize((s,s),Image.LANCZOS).save(f'{G}/public/icon-{s}.png')
comp(1024,1.02,Y,.13).convert('RGB').resize((512,512),Image.LANCZOS).save(f'{G}/public/icon-maskable.png')
def logo(size,k,bg=None):
    f=ImageFont.truetype(FT,k); im=Image.new('RGBA',(int(k*3.2),int(k*2.1)),(0,0,0,0)); d=ImageDraw.Draw(im); d.text((0,0),'KABUR',font=f,fill='#fff'); y=int(k*.98); wd=d.textlength('BANG!',font=f); d.rectangle([0,y,wd+k*.24,y+k*.98],fill=Y); d.text((k*.12,y-k*.07),'BANG!',font=f,fill='#15161a'); return im.crop(im.getbbox())
for n in ('splash','splash-dark'):
    s=Image.new('RGB',(2732,2732),'#15161a'); l=logo(0,300); s.paste(l,((2732-l.width)//2,(2732-l.height)//2),l); s.save(f'{G}/resources/{n}.png')
def cover(pg):
    pg.evaluate('K.rest()'); pg.evaluate(AUTO); pg.evaluate('K.begin(true)'); pg.evaluate("auto(g=>g.lot.plan.n===2&&g.z<g.lot.z0-9)"); pg.evaluate('''()=>{const g=K.game;g.gas=true;let i=0;while(g.state==='run'&&i++<3000){g.gas=true;g.update(1/30)}for(let j=0;j<16;j++)g.update(1/30);document.getElementById('ui').style.display='none';for(const l of g.street.lots)for(const c of l.coins)c.o.visible=false;const c=g.camera;c.position.set(.15,1.5,g.z-4.1);c.fov=36;c.lookAt(1.0,1.2,g.z);c.updateProjectionMatrix();K.renderer.render(g.scene,c)}'''); pg.screenshot(path='/tmp/cover.png')
run(cover,1200,750,'http://localhost:5199/?step=1')
c=Image.open('/tmp/cover.png').convert('RGBA'); l=logo(0,210); c.alpha_composite(l,(44,40)); d=ImageDraw.Draw(c); f=ImageFont.truetype(FT,74); t='Dua ribu, Bang!'; tw=d.textlength(t,font=f); x,y=640,40; d.rectangle([x,y,x+tw+48,y+92],fill='#fff'); d.polygon([(x+70,y+90),(x+112,y+90),(x+58,y+128)],fill='#fff'); d.text((x+24,y+1),t,font=f,fill='#15161a'); c.convert('RGB').save(f'{G}/../../public/covers/kabur-bang.png',optimize=False)
