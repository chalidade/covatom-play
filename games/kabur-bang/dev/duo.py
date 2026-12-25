"""Two real browsers play one round through an invite link. Needs the board Worker on :8799 and vite on :5199."""
import sys
from playwright.sync_api import sync_playwright
from PIL import Image
U='http://localhost:5199/'
with sync_playwright() as p:
    A=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']
    bs=[p.chromium.launch(args=A) for _ in range(2)]; pg=[b.new_page(viewport={'width':360,'height':640},locale='id-ID') for b in bs]; n=[0]
    for i,x in enumerate(pg): x.on('pageerror',lambda e,i=i:print('ERR',i,e))
    def shot(x): x.screenshot(path=f'/tmp/d{n[0]}.png',timeout=90000); n[0]+=1
    a,b=pg; a.goto(U); a.wait_for_selector('.bareng',timeout=120000); shot(a); a.click('.bareng'); a.fill('.fld input','Budi'); a.click('.sheet .main'); a.wait_for_selector('.seats .me',timeout=30000); code=a.inner_text('.rcode b')
    b.goto(U+'?r='+code.lower()); b.wait_for_selector('.sheet .fld input',timeout=120000); shot(b); b.fill('.fld input','Siti'); b.click('.sheet .main'); b.wait_for_selector('.seats .me',timeout=30000); b.wait_for_timeout(1500); shot(b); print('host sees',a.inner_text('.seats').split('\n'))
    a.click('.lobby > .main:not(.alt)'); a.wait_for_timeout(2600); shot(a)
    a.wait_for_timeout(4000)
    for x in pg: x.mouse.move(180,560); x.mouse.down()
    for k in range(6):
        for x in pg: x.wait_for_timeout(4000)
        print([x.inner_text('.mclock')+' '+x.inner_text('.money')+' | '+x.inner_text('.mrank').replace('\n',' ') for x in pg])
        for x in pg: x.mouse.up(); x.mouse.down()
    shot(a); shot(b)
    if b.is_visible('.honk.on'): b.dispatch_event('.honk','pointerdown'); a.wait_for_timeout(1200); shot(a)
    for x in pg: x.wait_for_selector('.rk',timeout=120000)
    shot(a); shot(b); print(a.inner_text('.rk').split('\n'),'||',b.inner_text('.acts'))
    b.click('.low .link'); b.wait_for_selector('.home'); a.wait_for_timeout(1500); print('after leave:',a.inner_text('.acts .main')); a.click('.low .link'); a.wait_for_selector('.pad'); a.mouse.move(120,500); a.mouse.down(); a.wait_for_timeout(5000); print('solo after:',a.evaluate("[document.querySelector('.hud').className,getComputedStyle(document.querySelector('.mrank')).display].join()"), a.inner_text('.sub')); shot(a)
    o=Image.new('RGB',(n[0]*226,400)); [o.paste(Image.open(f'/tmp/d{i}.png').convert('RGB').resize((222,395)),(i*226,0)) for i in range(n[0])]; o.save('/tmp/d.png')
