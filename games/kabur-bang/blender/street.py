"""Shop fronts and street furniture. Fronts face -Y (three.js +Z); UVs are in metres so the scans tile at real size."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pbr import *
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','build-models')
MATS.update({'glass':('#9fb6bf',.05,0,0),'dark':('#26282c',.5,.2,0),'frame':('#3a3d42',.4,.7,0),'gold':('#ffb21a',.25,1,0),'cream':('#e9dfc9',.6,0,0),'terpal':('#1f5fb0',.7,0,0),'terpal2':('#d9531e',.7,0,0),'ac':('#dcdcd6',.5,0,0),'lampu':('#ffedc0',.4,0,3),'neon':('#ffffff',.4,0,2.2),'fire':('#c21a14',.4,0,0),'car':('#1f9fb8',.3,.25,0),'cone':('#ee5512',.5,0,0)})
def B(x0,x1,y0,y1,z0,z1,m,s=1.0,bev=0): return boxuv(box((x1-x0,y1-y0,z1-z0),((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),m,bev),s)
def pic(x0,x1,z0,z1,y,m,side=-1):
    """A flat picture facing the street with 0..1 UVs."""
    bm=bmesh.new(); v=[bm.verts.new(c) for c in ((x0,y,z0),(x1,y,z0),(x1,y,z1),(x0,y,z1))]; bm.faces.new(v); me=bpy.data.meshes.new('p'); bm.to_mesh(me); bm.free(); o=bpy.data.objects.new('p',me); bpy.context.scene.collection.objects.link(o); me.materials.append(mat(m)); uv=me.uv_layers.new(name='UVMap')
    for i,c in enumerate(((0,0),(1,0),(1,1),(0,1))): uv.data[i].uv=c
    return o
def uvfix(o):
    if not o.data.uv_layers: boxuv(o)
    return o
def signbox(x0,x1,z0,z1,y,m,d=.16): return [B(x0-.03,x1+.03,y,y+d,z0-.03,z1+.03,'frame'),pic(x0,x1,z0,z1,y-.004,m)]
def ac(x,z,y): return [box((.80,.28,.55),(x,y-.16,z),'ac',.02),cyl(.20,.012,(x-.13,y-.305,z),'dark',(90,0,0),n=22)]+[torus(.08+.08*i,.005,(x-.13,y-.312,z),'ac',(90,0,0),n=10,k=3) for i in range(2)]+[box((.03,.30,.03),(x+s*.3,y-.15,z-.29),'steel',0) for s in (-1,1)]+[tube([(x+.42,y-.1,z-.1),(x+.52,y-.03,z-.3),(x+.52,y-.03,z-2.2)],.018,'white',k=4,s=2)]
def window(x,z,y,w=1.2,h=1.3): return [B(x-w/2,x+w/2,y-.03,y+.05,z-h/2,z+h/2,'frame'),B(x-w/2+.05,x+w/2-.05,y-.045,y,z-h/2+.05,z+h/2-.05,'glass'),B(x-.02,x+.02,y-.055,y,z-h/2,z+h/2,'frame'),B(x-w/2-.08,x+w/2+.08,y-.12,y+.02,z-h/2-.10,z-h/2-.02,'t_conc')]
def roofz(x0,x1,y0,z0,y1,z1,m,over=.0,th=.03):
    o=box((x1-x0,math.hypot(y1-y0,z1-z0),th),(0,0,0),m,0); boxuv(o); return T(o,((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),(math.degrees(math.atan2(z1-z0,y1-y0)),0,0))
def shell(w,d,h,m,floor='t_tile',ceil='cream',back='cream'):
    a=w/2; return [B(-a,-a+.18,0,d,0,h,m),B(a-.18,a,0,d,0,h,m),B(-a,a,d-.15,d,0,h,back),B(-a,a,0,d,-.02,.10,floor),B(-a+.18,a-.18,0,d-.15,h-.10,h,ceil)]

def mart():
    w,d=9.6,4.4; a=w/2; P=shell(w,d,3.3,'t_plas'); P+=[B(-a,a,.0,d,3.3,6.6,'t_plas'),B(-a-.05,a+.05,-.06,d,6.6,6.85,'t_conc')]
    P+=[B(-a+.18,a-.18,.10,.16,.10,.42,'dark')]
    for x in (-a+.18,-3.05,-1.45,1.45,3.05,a-.18): P.append(B(x-.035,x+.035,.06,.18,.10,3.0,'frame'))
    P+=[B(-a+.18,a-.18,.06,.18,2.42,2.50,'frame'),B(-a+.18,-1.45,.115,.125,.42,3.0,'glass'),B(1.45,a-.18,.115,.125,.42,3.0,'glass'),B(-1.45,-.05,.115,.125,.12,2.42,'glass'),B(.05,1.45,.115,.125,.12,2.42,'glass'),B(-.05,.05,.07,.17,.12,2.42,'frame')]+[box((.03,.05,.7),(s*.16,.06,1.2),'chrome',.01) for s in (-1,1)]
    for x0,x1,y in ((-4.5,-1.7,2.4),(1.9,4.5,2.4),(-1.6,1.8,4.15)): P+=[pic(x0,x1,.15,2.05,y-.26,'shelf'),B(x0,x1,y-.25,y,.10,2.05,'cream')]
    P+=[B(2.0,4.4,1.0,1.5,.1,1.05,'white'),B(2.0,4.4,.98,1.0,.62,.86,'fire'),B(2.5,2.95,1.1,1.4,1.05,1.40,'dark')]+[B(x-.6,x+.6,1.2,1.32,3.12,3.17,'neon') for x in (-3.2,0,3.2)]+[B(x-.6,x+.6,2.9,3.02,3.12,3.17,'neon') for x in (-3.2,0,3.2)]
    P+=signbox(-4.7,4.7,3.20,4.55,-.30,'s_mart',.34)+[B(-a,a,-.95,0,3.02,3.12,'white')]+[B(x-.5,x+.5,-.55,-.48,2.985,3.02,'neon') for x in (-3,0,3)]
    P+=window(-2.8,5.6,0)+window(2.8,5.6,0)+ac(-.3,5.4,0)+ac(.95,5.4,0)
    P+=[pic(-4.3,-3.3,1.5,2.3,.05,'s_iklan')]
    return P
def warung():
    w,d=5.6,3.0; a=w/2; P=[B(-a,a,d-.12,d,0,2.7,'t_worn'),B(-a,-a+.12,.7,d,0,2.7,'t_worn'),B(a-.12,a,.7,d,0,2.7,'t_worn'),B(-a,a,-.6,d,0,.06,'t_conc')]
    P+=[roofz(-a-.35,a+.35,-1.35,2.45,d+.2,3.15,'t_rust')]+[tube([(s*(a-.05),-1.2,0),(s*(a-.05),-1.2,2.46)],.035,'t_wood',curve=False) for s in (-1,1)]+[tube([(-a,-1.2,2.44),(a,-1.2,2.44)],.03,'t_wood',curve=False)]
    P+=[B(-a+.12,a-.12,.55,1.05,.06,.92,'t_wood'),B(-a+.05,a-.05,.42,1.12,.92,.97,'cream',bev=.01)]+[pic(-2.4,1.4,1.75,2.40,.62,'sachet'),B(-2.4,1.4,.63,.65,2.38,2.42,'t_wood')]
    P+=[pic(-2.6,2.6,1.15,2.25,2.84,'shelf')]
    for i,m in enumerate(('fire','yellow','green','orange','white')): P+=[cyl(.085,.22,(-2.2+i*.26,.72,1.08),'glass',n=16),cyl(.072,.13,(-2.2+i*.26,.72,1.045),m,n=14),cyl(.088,.03,(-2.2+i*.26,.72,1.20),m,n=16)]
    P+=[cyl(.12,.34,(.2,.78,1.14),'steel',n=20,bevel=.02),cyl(.08,.30,(.62,.80,1.12),'blue',n=16,bevel=.02),cyl(.17,.12,(1.25,.80,1.03),'steel',n=20,r2=.19)]+[ball(.045,(1.25+.07*math.cos(k),.80+.07*math.sin(k),1.10),'amber') for k in (0,1.3,2.5,3.8,5)]+[box((.36,.26,.20),(2.05,.78,1.07),'glass',.01),box((.30,.20,.10),(2.05,.78,1.02),'amber',.02)]
    P+=[B(-2.4,2.4,-.15,.17,.42,.47,'t_wood')]+[B(x-.03,x+.03,-.12,.14,.06,.42,'t_wood') for x in (-2.2,0,2.2)]
    P+=[pic(-2.5,2.5,2.05,2.95,-1.37,'s_warung'),B(-2.52,2.52,-1.365,-1.35,2.03,2.97,'t_wood')]+[tube([(1.1,0,2.6),(1.1,0,2.25)],.005,'dark',k=5,curve=False),ball(.05,(1.1,0,2.20),'lampu')]
    return P
def atm():
    P=shell(3.6,2.0,2.7,'white',back='blue')+[B(-1.75,1.75,.0,.05,.10,.16,'frame')]
    for i,(x,m) in enumerate(((-1.12,'fire'),(0,'blue'),(1.12,'green'))): P+=[B(x-.42,x+.42,1.05,1.75,.10,1.95,'white',bev=.02),B(x-.42,x+.42,1.035,1.06,1.55,1.95,m),B(x-.30,x+.30,1.02,1.06,1.02,1.45,'dark'),pic(x-.24,x+.24,1.06,1.42,1.012,'s_screen'),B(x-.34,x+.34,.88,1.06,.86,.90,'steel'),box((.22,.10,.02),(x-.08,.95,.915),'dark',.004),B(x-.16,x+.16,1.02,1.06,.62,.68,'dark')]
    P+=[B(-1.62,1.62,.04,.05,.10,2.35,'glass')]+[B(x-.02,x+.02,.02,.07,.10,2.35,'frame') for x in (-1.6,-.55,.55,1.6)]+signbox(-1.8,1.8,2.45,3.35,-.18,'s_atm',.3)+[B(-1.3,1.3,.9,1.0,2.56,2.60,'neon'),B(-1.9,1.9,-.15,2.05,3.35,3.45,'dark')]; return P
def kafe():
    w,d=8.4,4.2; a=w/2; P=shell(w,d,3.2,'t_brick',floor='t_wood',back='t_brick')+[B(-a,a,0,d,3.2,6.3,'t_brick'),B(-a-.05,a+.05,-.08,d,6.3,6.5,'dark')]
    P+=[B(-a+.18,-1.0,.0,.14,.10,.75,'t_brick'),B(1.6,a-.18,.0,.14,.10,.75,'t_brick'),B(-a+.18,a-.18,.02,.12,2.7,3.2,'dark')]+[B(x-.03,x+.03,.03,.11,.10,2.7,'dark') for x in (-3.0,-2.0,-1.0,1.6,2.5,3.4)]+[B(-a+.18,-1.0,.065,.075,.75,2.7,'glass'),B(1.6,a-.18,.065,.075,.75,2.7,'glass')]
    P+=[B(-3.6,.4,2.6,3.3,.1,1.15,'t_wood'),B(-3.7,.5,2.5,3.35,1.15,1.20,'cream'),box((.75,.45,.45),(-2.6,2.95,1.43),'steel',.03),pic(-3.6,.4,1.6,2.7,d-.16,'shelf')]+[ball(.09,(x,2.2,2.35),'lampu') for x in (-3,-1.8,-.6,2.3,3.2)]+[tube([(x,2.2,3.1),(x,2.2,2.43)],.006,'dark',k=5,curve=False) for x in (-3,-1.8,-.6,2.3,3.2)]
    P+=signbox(-2.6,2.6,3.45,4.43,-.14,'s_kafe',.12)+window(-2.7,5.45,0,1.5,1.2)+window(0,5.45,0,1.5,1.2)+window(2.7,5.45,0,1.5,1.2)
    P+=[tube([(-4.1+i*8.2/40,-1.9,2.9-.28*abs(math.sin(i*math.pi/10))) for i in range(41)],.006,'dark',k=4,curve=False)]+[ball(.045,(-4.1+i*8.2/20,-1.9,2.84-.28*abs(math.sin(i*2*math.pi/10))),'lampu',u=10,v=8) for i in range(21)]+[tube([(s*4.1,-1.9,0),(s*4.1,-1.9,2.95)],.03,'dark',curve=False) for s in (-1,1)]
    P+=[roofz(-a+.1,a-.1,-1.15,2.62,.02,3.05,'terpal2')]; return P
def ruko(k):
    w,d=4.8,1.2; a=w/2; P=[B(-a,a,0,d,0,6.9,'t_plas'),B(-a,-a+.28,-.12,.1,0,6.9,'t_conc'),B(a-.28,a,-.12,.1,0,6.9,'t_conc'),B(-a,a,-1.0,.1,3.15,3.32,'t_conc'),B(-a-.04,a+.04,-.2,d,6.9,7.1,'t_conc'),B(-a+.3,a-.3,-.03,.02,.02,2.85,'t_shut'),B(-a+.28,a-.28,-.20,.05,2.80,3.12,'frame'),B(-a+.3,a-.3,-.05,.0,.0,.06,'dark')]
    P+=signbox(-2.0,2.0,3.38,4.38,-.98,f's_ruko{k}',.10)+[tube([(x,-.9,3.3),(x,-.9,3.42)],.02,'steel',curve=False) for x in (-1.6,1.6)]
    if k%2: P+=window(-1.1,5.45,0,1.3,1.5)+window(1.1,5.45,0,1.3,1.5)
    else: P+=[B(-1.9,1.9,-.02,.03,4.75,6.4,'frame')]+[B(-1.85+i*.93,-1.85+i*.93+.86,-.035,0,4.8,6.35,'glass') for i in range(4)]
    P+=ac(1.2 if k%2 else -1.2,4.62,0)[:7]; return P
def pasar():
    P=[]
    for j,(x,m) in enumerate(((-2.05,'terpal'),(2.05,'terpal2'))):
        P+=[roofz(x-1.95,x+1.95,-1.0,2.05,.8,2.65,m),roofz(x-1.95,x+1.95,2.6,2.1,.8,2.65,m)]+[tube([(x+sx*1.85,y,0),(x+sx*1.85,y,2.1)],.028,'t_wood',curve=False,k=6) for sx in (-1,1) for y in (-.9,2.5)]
        P+=[B(x-1.6,x+1.6,.2,1.5,0,.72,'t_wood'),roofz(x-1.65,x+1.65,.05,.74,1.55,1.0,'cream')]
        for c in range(4):
            mm=(('fire','amber','green','yellow'),('orange','dred','green','cream'))[j][c]
            for r in range(3):
                for i in range(4): P.append(ball(.075,(x-1.38+c*.80+i*.155+(r%2)*.05,.28+r*.32+(i%2)*.10,.86+r*.055),mm,u=10,v=7))
    P+=[pic(-1.9,1.9,2.55,3.25,-1.02,'s_pasar'),B(-1.92,1.92,-1.015,-1.0,2.53,3.27,'t_wood')]+[ball(.05,(x,.2,2.15),'lampu') for x in (-2,2)]; return P
def tembok(): # garden wall filler
    return [B(-2.4,2.4,0,.15,0,1.9,'t_worn'),B(-2.45,2.45,-.04,.19,1.9,1.98,'t_conc')]+[B(x-.12,x+.12,-.05,.2,0,2.1,'t_conc') for x in (-2.35,2.35)]
def tiang(): return [cyl(.13,8.2,(0,0,4.1),'t_conc',r2=.09,n=14)]+[uvfix(box((1.7,.09,.09),(0,0,z),'steel',.0)) for z in (7.7,7.1)]+[cyl(.035,.14,(x,0,7.82),'dark',n=8) for x in (-.75,-.3,.3,.75)]+[cyl(.22,.6,(.28,.0,6.3),'ac',n=18,bevel=.03),box((.30,.012,.22),(0,-.125,1.65),'yellow',0),text('SEDOT WC',.05,(0,-.134,1.69),'ink',d=.002),text('0812-KABUR',.038,(0,-.134,1.62),'ink',d=.002)]
def lampu(): return [cyl(.09,.5,(0,0,.25),'dark',n=14,bevel=.02),cyl(.055,5.4,(0,0,2.7),'frame',r2=.04,n=12),tube([(0,0,5.35),(0,-.3,5.65),(0,-1.2,5.75)],.035,'frame'),box((.20,.55,.09),(0,-1.4,5.74),'frame',.03),box((.15,.46,.02),(0,-1.4,5.69),'neon',.004)]
def rambu(): return [cyl(.028,2.3,(0,0,1.15),'steel',n=12),box((.60,.02,.78),(0,-.025,2.0),'white',.004),pic(-.29,.29,1.62,2.38,-.037,'s_gratis')]
def cone(): return [box((.36,.36,.03),(0,0,.015),'rubber',.008),cyl(.13,.62,(0,0,.34),'cone',r2=.025,n=24),cyl(.108,.10,(0,0,.34),'white',r2=.090,n=24),cyl(.078,.08,(0,0,.48),'white',r2=.064,n=24)]
def papan(): return [cyl(.09,3.0,(s*1.5,.1,1.5),'frame',n=12) for s in (-1,1)]+[box((4.2,.14,2.3),(0,.08,4.05),'frame',.02),pic(-2.02,2.02,2.98,5.12,0,'s_iklan')]+[tube([(x,.05,5.2),(x,-.5,5.45)],.015,'dark',k=6) for x in (-1.3,0,1.3)]+[box((.28,.10,.05),(x,-.52,5.44),'neon',.01) for x in (-1.3,0,1.3)]
def coin(): return [cyl(.17,.035,(0,0,0),'gold',(90,0,0),n=36,bevel=.006),torus(.155,.010,(0,-.019,0),'gold',(90,0,0),n=36,k=6),torus(.155,.010,(0,.019,0),'gold',(90,0,0),n=36,k=6),text('500',.115,(0,-.021,0),'gold',(90,0,0),.012),text('500',.115,(0,.021,0),'gold',(90,0,180),.012)]
def sampah(): return [cyl(.22,.75,(0,0,.42),'green',r2=.26,n=20,bevel=.02),cyl(.275,.05,(0,0,.82),'green',n=20,bevel=.015),box((.2,.01,.2),(0,-.255,.5),'white',.002)]
def troli():
    P=[tube([(-.26,.45,.98),(.26,.45,.98)],.014,'fire',curve=False)]+[tube([(s*.26,.45,.98),(s*.26,.36,.55),(s*.25,-.38,.62)],.010,'chrome',curve=False,k=6) for s in (-1,1)]
    for z in (.55,.65,.75,.85): k=(z-.55)*.35; P.append(tube([(-.25-k*.2,-.40-k,z+.04),(.25+k*.2,-.40-k,z+.04),(.25+k*.2,.36+k*.3,z),(-.25-k*.2,.36+k*.3,z),(-.25-k*.2,-.40-k,z+.04)],.005,'chrome',k=5,curve=False))
    P+=[tube([(x,-.40,.58),(x,-.51,.90)],.004,'chrome',k=4,curve=False) for x in (-.2,-.1,0,.1,.2)]+[tube([(s*.262,y,.55),(s*.272,y*1.15,.88)],.004,'chrome',k=4,curve=False) for s in (-1,1) for y in (-.3,-.15,0,.15,.3)]+[box((.50,.74,.012),(0,-.01,.555),'steel',0),box((.46,.70,.012),(0,0,.24),'steel',0)]
    P+=[tube([(s*.24,.34,.55),(s*.24,.34,.12)],.010,'chrome',curve=False,k=6) for s in (-1,1)]+[tube([(s*.22,-.34,.57),(s*.22,-.32,.12)],.010,'chrome',curve=False,k=6) for s in (-1,1)]+[cyl(.055,.025,(sx*.23,sy*.33,.055),'rubber',(0,90,0),n=16) for sx in (-1,1) for sy in (-1,1)]
    return P+[box((.20,.26,.30),(-.10,-.12,.72),'yellow',.01),box((.16,.16,.22),(.12,.05,.68),'blue',.01),cyl(.045,.26,(.12,-.24,.70),'green',n=12,bevel=.01)]
def angkot():
    r=empty('root'); P=[loft([(-1.90,.62,.66,.16,0,6),(-1.86,.66,.74,.24,0,6),(-1.55,.74,.77,.34,0,6),(-1.30,.78,.78,.38,0,7),(1.70,.78,.78,.40,0,7),(1.84,.76,.76,.36,0,6),(1.88,.74,.70,.28,0,6)],'car',k=24),
       loft([(-1.36,1.14,.72,.10,0,5),(-1.10,1.36,.70,.26,0,5),(-.72,1.48,.70,.36,0,5.5),(.2,1.50,.70,.39,0,6),(1.45,1.49,.70,.38,0,6),(1.76,1.40,.68,.28,0,5),(1.82,1.2,.66,.10,0,5)],'car',k=24)]
    P+=mirror(lambda s:[T(box((.03,x1-x0,.40),(0,0,0),'gloss',.01),(s*.700,(x0+x1)/2,1.45),(0,-s*3,0)) for x0,x1 in ((-.78,-.12),(-.04,.72),(.80,1.52))]+[B(s*.785-.006,s*.785+.006,-1.5,1.7,.78,.90,'yellow'),cyl(.31,.05,(s*.755,-1.18,.31),'dark',(0,90,0),n=26),cyl(.31,.05,(s*.755,1.12,.31),'dark',(0,90,0),n=26),ball(1,(s*.52,-1.86,.80),'lens',(.14,.06,.10)),ball(1,(s*.62,1.86,.84),'red',(.08,.05,.15)),tube([(s*.74,-1.02,1.18),(s*.92,-1.05,1.24)],.012,'dark'),box((.05,.10,.17),(s*.95,-1.05,1.26),'dark',.02)])
    P+=[T(box((1.24,.03,.66),(0,0,0),'gloss',.02),(0,-1.215,1.375),(-40,0,0)),box((1.10,.03,.36),(0,1.825,1.40),'gloss',.02),box((1.5,.14,.16),(0,-1.90,.44),'dark',.04),box((1.5,.12,.16),(0,1.89,.44),'dark',.04),box((.42,.012,.13),(0,-1.975,.46),'plate',.004),box((.42,.012,.13),(0,1.955,.60),'plate',.004),text('D 1902 KG',.07,(0,1.963,.60),'ink',(90,0,180),.003),box((.9,.22,.15),(0,-.62,1.92),'yellow',.03),text('CICAHEUM – LEDENG',.075,(0,-.735,1.92),'ink',d=.003),text('UTAMAKAN KABUR',.10,(0,1.825,1.10),'white',(90,0,180),.003)]
    node('body',[uvfix(p) for p in P],(0,0,0),r)
    for i,(x,y) in enumerate(((.70,-1.18),(-.70,-1.18),(.70,1.12),(-.70,1.12))): node(f'wheel{i}',[uvfix(p) for p in [torus(.20,.075,(x,y,.275),'rubber',(0,90,0),n=26,k=10,sq=1.15),cyl(.15,.12,(x,y,.275),'steel',(0,90,0),n=20,bevel=.02),cyl(.04,.14,(x,y,.275),'dark',(0,90,0),n=12)]],(x,y,.275),r)
def kucing():
    """A sitting/walking kampung cat, low detail, only seen from a distance."""
    r=empty('root'); C='orange'
    MATS['oyen']=('#c4702a',.85,0,0); C='oyen'
    b=[loft([(-.17,.20,.035,.045,0,2),(-.12,.205,.058,.068,0,2),(0,.20,.062,.070,0,2),(.12,.205,.060,.072,0,2),(.19,.215,.030,.035,0,2)],C,k=14),loft([(-.13,.225,.035,.04,30,2),(-.19,.265,.033,.038,30,2),(-.22,.29,.03,.035,30,2)],C,k=12),ball(1,(0,-.255,.315),C,(.048,.055,.044)),ball(1,(0,-.300,.300),'cream',(.022,.020,.016)),ball(.006,(0,-.318,.308),'dred')]+mirror(lambda s:[cyl(.018,.040,(s*.028,-.245,.360),C,(0,s*12,0),r2=.002,n=8),ball(.008,(s*.020,-.302,.324),'ink')])
    node('body',b,(0,0,0),r); node('tail',[tube([(0,.18,.22),(0,.27,.24),(0,.33,.32),(0,.34,.42)],lambda t:.017-.006*t,C,k=8)],(0,.18,.22),r)
    for i,(x,y) in enumerate(((.034,-.12),(-.034,-.12),(.036,.13),(-.036,.13))): node(f'leg{i}',[tube([(x,y,.20),(x,y+.01,.11),(x,y-.004,.02)],lambda t:.024-.012*t,C,k=8),ball(1,(x,y-.012,.012),'cream',(.016,.024,.012),u=10,v=6)],(x,y,.19),r)
MATS.update({k:('#ffffff',.6,0,0) for k in ('t_plas','t_brick','t_conc','t_worn','t_zinc','t_rust','t_shut','t_tile','t_wood','t_roof','shelf','sachet','s_mart','s_warung','s_kafe','s_atm','s_gratis','s_iklan','s_pasar','s_screen','s_ruko0','s_ruko1','s_ruko2','s_ruko3','s_ruko4')})
def palang(): return [box((1.0,.03,.17),(0,0,z),'white',.004) for z in (.86,.55)]+[T(box((.10,.034,.21),(0,0,0),'fire',0),(x,0,z),(0,28,0)) for z in (.86,.55) for x in (-.36,-.12,.12,.36)]+[box((.05,.05,1.0),(s*.44,0,.5),'steel',0) for s in (-1,1)]+[box((.06,.5,.05),(s*.44,0,.03),'steel',0) for s in (-1,1)]
def gerobak():
    P=[B(-.52,.52,-.36,.36,.42,1.0,'t_wood'),B(-.56,.56,-.40,.40,1.0,1.04,'cream'),B(-.52,.52,.33,.36,1.04,1.62,'glass'),B(-.52,.52,-.36,-.33,1.04,1.62,'glass'),B(-.62,.62,-.48,.48,1.86,1.91,'fire')]+[box((.035,.035,.84),(sx*.50,sy*.34,1.45),'t_wood',0) for sx in (-1,1) for sy in (-1,1)]
    P+=[pic(-.60,.60,1.62,1.86,.485,'s_bakso',1),pic(-.60,.60,1.62,1.86,-.485,'s_bakso'),B(-.60,.60,-.48,.48,1.63,1.85,'cream'),pic(-.50,.50,.55,.92,-.365,'s_bakso'),cyl(.17,.26,(-.24,0,1.18),'steel',n=20,bevel=.02)]+[ball(.045,(-.24+.09*math.cos(k),.09*math.sin(k),1.31),'cream',u=8,v=6) for k in (0,1.6,3.1,4.6)]+[cyl(.035,.20,(.10+i*.12,.12,1.14),m,n=10) for i,m in enumerate(('fire','yellow','dred'))]+[torus(.25,.03,(s*.56,.02,.28),'rubber',(0,90,0),n=24,k=6) for s in (-1,1)]+[cyl(.23,.02,(s*.56,.02,.28),'steel',(0,90,0),n=12) for s in (-1,1)]
    for f in P:
        pass
    return P
def lubang():
    bm=bmesh.new(); import random; rn=random.Random(5); n=22; rings=[]
    for k,(q,z) in enumerate(((1.0,.012),(.86,.016),(.70,.006),(.0,.004))):
        if q==0: rings.append([bm.verts.new((0,0,z))]); continue
        rings.append([bm.verts.new((math.cos(2*math.pi*i/n)*.48*q*(1+.16*math.sin(i*2.1)+.07*math.sin(i*5)),math.sin(2*math.pi*i/n)*.42*q*(1+.16*math.sin(i*2.1)+.07*math.sin(i*5)),z)) for i in range(n)])
    for a,b in zip(rings[:2],rings[1:3]):
        for i in range(n): bm.faces.new((a[i],a[(i+1)%n],b[(i+1)%n],b[i]))
    edge=boxuv(obj(bm.copy(),'t_worn',smooth=False)); bm.free(); hole=bmesh.new(); c=hole.verts.new((0,0,.013)); r=[hole.verts.new((math.cos(2*math.pi*i/n)*.35*(1+.16*math.sin(i*2.1)+.07*math.sin(i*5)),math.sin(2*math.pi*i/n)*.31*(1+.16*math.sin(i*2.1)+.07*math.sin(i*5)),.013)) for i in range(n)]
    for i in range(n): hole.faces.new((c,r[i],r[(i+1)%n]))
    return [edge,uvfix(obj(hole,'air'))]+[ball(.05,(.40*math.cos(a),.36*math.sin(a),.02),'t_conc',(1,1,.6),u=7,v=5) for a in (.4,1.9,2.6,4.1,5.3)]
def polisitidur():
    P=[]; n=12; w=3.7
    for i in range(n):
        bm=bmesh.new(); x0=-w/2+w/n*i; x1=x0+w/n; pr=[(-.24,0),(-.17,.05),(-.06,.085),(.06,.085),(.17,.05),(.24,0)]; A=[bm.verts.new((x0,y,z)) for y,z in pr]; C=[bm.verts.new((x1,y,z)) for y,z in pr]
        for k in range(5): bm.faces.new((A[k],A[k+1],C[k+1],C[k]))
        bm.faces.new(A); bm.faces.new(C); P.append(obj(bm,'yellow' if i%2 else 'rubber',ang=60))
    return P
MATS['air']=('#141210',.08,0,0)
def kopi(): return [cyl(.075,.25,(0,0,0),'es',r2=.10,n=20),cyl(.104,.022,(0,0,.135),'white',n=20,bevel=.004),ball(.098,(0,0,.14),'glass',(1,1,.6),u=16,v=8),cyl(.008,.30,(.02,0,.25),'green',(0,10,0),n=8),cyl(.0935,.09,(0,0,.02),'cream',r2=.099,n=20)]
def karcis(): return [box((.44,.012,.26),(0,0,0),'yellow',.004),pic(-.21,.21,-.12,.12,-.008,'s_karcis'),T(pic(-.21,.21,-.12,.12,0,'s_karcis'),(0,.008,0),(0,0,180))]
def magnet(): return [torus(.13,.045,(0,0,.02),'fire',(90,0,0),n=30,k=10,arc=180)]+[cyl(.045,.12,(s*.13,0,-.04),'fire',n=14) for s in (-1,1)]+[cyl(.046,.07,(s*.13,0,-.125),'chrome',n=14) for s in (-1,1)]
MATS['es']=('#6b3f22',.12,0,0)
MATS.update({k:('#ffffff',.6,0,0) for k in ('s_bakso','s_karcis')})
ST=dict(lubang=lubang,polisitidur=polisitidur,palang=palang,gerobak=gerobak,kopi=kopi,karcis=karcis,magnet=magnet,mart=mart,warung=warung,atm=atm,kafe=kafe,pasar=pasar,tembok=tembok,tiang=tiang,lampu=lampu,rambu=rambu,cone=cone,papan=papan,coin=coin,sampah=sampah,troli=troli,**{f'ruko{i}':(lambda i=i:ruko(i)) for i in range(5)})
RG=dict(angkot=angkot,kucing=kucing)
if __name__=='__main__':
    for n in sys.argv[1:] or [*ST,*RG]:
        reset()
        if n in RG: RG[n]()
        else: node('m',[uvfix(o) for o in ST[n]()])
        export(f'{OUT}/{n}.glb',uv=True)
