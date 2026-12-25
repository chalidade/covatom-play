"""Plays with human reaction times and prints how far each skill level gets."""
from play import run
from p3auto import AUTO
def f(pg):
    pg.evaluate('K.rest()'); pg.evaluate(AUTO)
    import sys
    if len(sys.argv)>1: pg.evaluate('r=>{window.R=r}',sys.argv[1:3])
    print(pg.evaluate('''async()=>{const g=K.game;g.moveCamera=()=>{};g.street.update=()=>{};g.bike.update=()=>{};g.animate=()=>{};const out={};for(const [name,mean,sd,slip,aim] of [['santai',.36,.08,.06,.11],['biasa',.28,.05,.025,.07],['jago',.21,.03,.006,.04]]){const L=[],S=[],T=[],W={},K2={};for(let r=0;r<60;r++){if(window.R)g.setBike(window.R[1],window.R[0],'#ffffff');g.start();let t=0,due=0,want=true,ln=0,ld=0,plan=null;const real=g.shift.bind(g);while(g.state==='run'&&t<900){t+=1/60;let ask=0;g.shift=d=>{ask=d};const w=think(g);g.shift=real;if(ask){if(!ld)ld=t+Math.max(.12,mean+sd*(Math.random()+Math.random()-1)*1.7)*(Math.random()<slip*2?2.2:1);if(t>=ld){real(ask);ld=t+.12}}else ld=0;
if(w!==want){if(!due)due=t+Math.max(.12,mean+sd*(Math.random()+Math.random()-1)*1.7)+(Math.random()<slip?.3:0);if(t>=due){want=w;due=0}}else due=0;g.gas=want;const a=g.acting();if(a){if(plan===null)plan=t+.35+Math.random()*.1;if(t>=plan){const c=.5+(Math.random()+Math.random()-1)*aim*1.7/.575*1;const dist=Math.abs(a.needle-Math.min(1,Math.max(0,c)));if(dist<.03){g.act();plan=null}}}else plan=null;if(g.coffee&&g.level===1&&g.speed>3&&Math.random()<.02)g.useCoffee();if(g.coffee&&g.lot.plan.kind==='chase'&&g.gap<1.4)g.useCoffee();g.update(1/60)}g.shift=real;L.push(g.passed);S.push(g.saved);T.push(t);const k=g.lot.plan.kind;W[k]=(W[k]||0)+1}const q=(a,p)=>a.sort((x,y)=>x-y)[Math.floor(a.length*p)];out[name]={lots:[q(L,.1),q(L,.5),q(L,.9)],saved:[q(S,.1),q(S,.5),q(S,.9)],secs:[.1,.5,.9].map(p=>Math.round(q(T,p))),died:W}}return JSON.stringify(out)}'''))
run(f)
