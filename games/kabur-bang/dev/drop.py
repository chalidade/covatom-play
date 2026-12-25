"""Connection trouble: blocked sockets, a socket that dies while the player is in WhatsApp, a silent one. Board on :8799, vite on :5199."""
from play import run
FAKE="""(()=>{const R=window.WebSocket;window.M='ok';window.ALL=[];window.WebSocket=class extends R{constructor(u,...a){super(M==='block'&&u.includes('/v1/room/')?'ws://127.0.0.1:9/':u,...a);if(u.includes('/v1/room/')){ALL.push(this);this.addEventListener('message',e=>{if(M==='mute')e.stopImmediatePropagation()})}}}})()"""
def f(pg):
    seen=lambda: bool(pg.query_selector('.seats .me')); mode=lambda m: pg.evaluate("m=>{window.M=m}",m)
    pg.add_init_script(FAKE); pg.evaluate("localStorage.setItem('kabur-bang.v1',JSON.stringify({runs:3,name:'Budi',tut:true}))"); pg.reload(); pg.wait_for_selector('.bareng',timeout=120000)
    if pg.query_selector('.sheet header .ico'): pg.click('.sheet header .ico')
    def vis(h): pg.evaluate("h=>{Object.defineProperty(document,'hidden',{value:h,configurable:true});document.dispatchEvent(new Event('visibilitychange'))}",h)
    pg.click('.bareng'); pg.click('.sheet .main'); pg.wait_for_selector('.seats .me',timeout=20000); code=pg.inner_text('.rcode b'); print('joined',flush=True)
    vis(True); mode('block'); pg.evaluate('ALL.at(-1).close()'); pg.wait_for_timeout(45000); print('away 45 s, connected:',seen()); print(pg.inner_text('.trouble').split('\n'),flush=True); pg.screenshot(path='/tmp/t.png')
    mode('ok'); vis(False); pg.wait_for_selector('.seats .me',timeout=5000); print('back: same room',pg.inner_text('.rcode b')==code,flush=True)
    vis(True); mode('mute'); vis(False); pg.wait_for_timeout(5500); print('silent socket noticed:',not seen()); mode('ok'); pg.wait_for_selector('.seats .me',timeout=20000); print('recovered',flush=True)
    pg.click('.sheet header .ico'); pg.click('.bareng'); pg.wait_for_selector('.seats .me',timeout=5000); print('reopened lobby ok',flush=True)
run(f)
