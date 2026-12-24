import sys
from playwright.sync_api import sync_playwright
def run(fn,w=390,h=844,url='http://localhost:5199/?step=1&t=38000&n=Budi',lang='id-ID'):
    with sync_playwright() as p:
        b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); pg=b.new_page(viewport={'width':w,'height':h},locale=lang); pg.on('pageerror',lambda e:print('ERR',e)); pg.on('console',lambda m:m.type in('error','warning') and 'GL Driver' not in m.text and print(m.type,m.text[:400]))
        pg.goto(url); pg.wait_for_function('window.K',timeout=120000); fn(pg)
