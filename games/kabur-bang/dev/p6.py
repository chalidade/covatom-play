from play import run
from p3auto import AUTO
from PIL import Image
C=["g.lot.plan.n===2&&g.lot.blocks.some(b=>g.z-b.z<4.5&&g.z>b.z)","g.lot.plan.n===3&&g.lot.item&&g.z-g.lot.item.z<5","g.lot.plan.kind==='normal'&&g.lot.plan.n===3&&g.acting()","g.lot.plan.n===4&&g.z<g.lot.z0-9","g.lot.plan.n===4&&g.z<g.lot.z0-32","g.lot.plan.n===5&&g.z<g.lot.z0-6","g.lot.plan.n===7&&g.z<g.lot.z0-4","g.lot.plan.n===9&&g.z<g.lot.z0-20"]
def f(pg):
    pg.evaluate('K.rest()'); pg.evaluate(AUTO); pg.evaluate('K.begin(true)')
    for i,c in enumerate(C):
        pg.evaluate('window.noact=%s'%('true' if i==2 else 'false')); print(pg.evaluate(f'auto(g=>{c})')); 
        if i==4: pg.evaluate("K.game.gap=1.4;K.step(8)")
        pg.evaluate('K.step(1)'); pg.wait_for_timeout(180); pg.wait_for_timeout(300 if i==2 else 0); pg.screenshot(path=f'/tmp/h{i}.png')
run(f)
o=Image.new('RGB',(4*395,850*2)); [o.paste(Image.open(f'/tmp/h{i}.png').convert('RGB'),(i%4*395,i//4*850)) for i in range(8)]; o.save('/tmp/h.png')
