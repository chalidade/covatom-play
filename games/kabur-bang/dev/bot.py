"""Plays with human reaction times and prints how far each skill level gets."""
from play import run
def f(pg):
    pg.evaluate('K.rest()')
    print(pg.evaluate('''async()=>{const g=K.game;g.moveCamera=()=>{};g.street.update=()=>{};g.bike.update=()=>{};g.animate=()=>{};const out={};for(const [name,mean,sd,slip] of [['santai',.34,.08,.05],['biasa',.27,.05,.02],['jago',.21,.03,.005]]){const L=[],S=[],T=[];for(let r=0;r<40;r++){g.start();let t=0,seen=0,due=0,want=true,why='';while(g.state==='run'&&t<900){t+=1/60;const L2=g.lot,z=L2.hazardZ;let d=g.level;if(L2.plan.hazard==='cat'&&g.z>z&&g.z-z<3&&Math.abs(g.cat.x)<1&&g.cat.hit<=0)d=1;if(L2.plan.hazard==='trolley'&&g.z>z-2&&g.z-z+2<3&&Math.abs(g.cart.position.x)<1)d=1;const w=d===0;if(w!==want){if(!due)due=t+Math.max(.12,mean+sd*(Math.random()+Math.random()-1)*1.7)+(Math.random()<slip?.3:0);if(t>=due){want=w;due=0}}else due=0;g.gas=want;g.update(1/60)}L.push(g.passed);S.push(g.saved);T.push(t)}const q=(a,p)=>a.sort((x,y)=>x-y)[Math.floor(a.length*p)];out[name]={lots:[q(L,.1),q(L,.5),q(L,.9)],saved:[q(S,.1),q(S,.5),q(S,.9)],secs:Math.round(q(T,.5))}}return JSON.stringify(out,null,1)}'''))
run(f)
