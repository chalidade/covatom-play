from play import run
from p3auto import AUTO
from PIL import Image
S='{"best":42000,"wallet":26500,"runs":5,"bike":"bebek","rider":"udin","tut":true,"giftAt":2,"giftDay":0,"stock":{"kopi":2,"karcis":1},"up":{"kopi":1,"magnet":0,"akting":2},"cards":[0,1,3,5,8,12],"stats":{"lots":60,"near":14,"acts":12,"chases":4,"caught":25,"reach":9,"best":42000,"coins":90}}'
def f(pg):
    n=[0]
    def shot(): pg.wait_for_timeout(350); pg.screenshot(path=f'/tmp/k{n[0]}.png'); n[0]+=1
    pg.evaluate("s=>localStorage.setItem('kabur-bang.v1',s)",S); pg.reload(); pg.wait_for_function('window.K'); pg.evaluate('K.rest()'); pg.click('.sheet .main'); pg.wait_for_timeout(200); pg.evaluate('K.step(40)'); shot()
    pg.click('nav .tab:nth-child(1)')
    for i in range(7):
        pg.click('.step .ico:last-child'); pg.wait_for_timeout(900); pg.evaluate('K.step(3)'); shot()
    pg.click('.step .main'); pg.click('.sheet header .ico'); pg.click('nav .tab:nth-child(2)'); pg.click('.cols.helm .col:nth-child(3)'); pg.wait_for_timeout(600); pg.evaluate('K.step(3)'); shot(); pg.click('.sheet header .ico'); pg.click('nav .tab:nth-child(4)'); shot(); pg.click('.sheet header .ico')
    pg.evaluate('K.begin(true)'); pg.evaluate(AUTO); print(pg.evaluate("auto(g=>g.lot.humpZ!==null&&g.z-g.lot.humpZ<4&&g.z>g.lot.humpZ,40000)")); pg.evaluate('K.step(1)'); shot()
    print(pg.evaluate("auto(g=>g.lot.plan.n>5&&g.lot.blocks.some(b=>b.kind==='lubang'&&g.z-b.z<5&&g.z>b.z),40000)")); pg.evaluate('K.step(1)'); shot()
    pg.evaluate("()=>{const g=K.game;g.shield=false;g.catchBy(null,'time');K.step(60);K.step(40)}"); pg.wait_for_timeout(500); shot(); print(pg.evaluate('JSON.stringify([K.save.stats,K.save.cards,K.save.rider])'))
run(f)
N=13; o=Image.new('RGB',(7*300,650*2)); [o.paste(Image.open(f'/tmp/k{i}.png').convert('RGB').resize((296,641)),(i%7*300,i//7*650)) for i in range(N)]; o.save('/tmp/k.png')
