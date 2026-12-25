"""Long automatic runs with every rider: looks for crashes and leaks."""
from play import run
from p3auto import AUTO
def f(pg):
    pg.evaluate('K.rest()'); pg.evaluate(AUTO)
    for i,r in enumerate(['udin','siti','kantor','caca','emak','ojol','pakrt','dodi']):
        pg.evaluate("async r=>{if(/siti|emak|caca/.test(r))await K.assets.femaleClips();const m=r==='dodi'?'kang1':r;await K.assets.person(m);K.game.setBike(['bebek','matic','skuter'][r.length%3],r,'#1a4fb0','proyek')}",r)
        pg.evaluate('K.begin(true)'); out=pg.evaluate("(n)=>{const g=K.game;let c=0;for(let j=0;j<8&&g.lot.plan.n<n;j++){auto(g=>g.lot.plan.n>=n,20000);if(g.state!=='run'){for(let q=0;q<60;q++)g.update(1/30);g.render();g.revive();c++}if(j%2)g.useCoffee()}K.step(1);return [g.lot.plan.n,g.saved,c,g.street.lots.length,g.guards.length,g.scene.children.length,K.renderer.info.memory.geometries,K.renderer.info.memory.textures,g.flying.length]}",22 if i%2 else 30); print(r,out)
run(f)
