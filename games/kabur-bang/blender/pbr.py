"""Small modelling kit with named PBR materials. Blender -Y is the front (three.js +Z)."""
import bpy, bmesh, math, os
from mathutils import Vector, Matrix
MATS = {  # name: (hex, roughness, metallic, emissive)
 'paint':('#c4121a',.28,.25,0), 'paint2':('#e9e6de',.32,.1,0), 'plastic':('#1b1c1f',.55,0,0), 'gloss':('#0c0c0e',.18,.1,0), 'rubber':('#171718',.92,0,0), 'seat':('#1d1a19',.68,0,0), 'tan':('#6d4023',.62,0,0),
 'chrome':('#d9dce0',.12,1,0), 'steel':('#8f9398',.38,1,0), 'cast':('#5c5f63',.55,.8,0), 'alloy':('#2a2b2e',.35,.8,0), 'lens':('#f4f6f8',.06,.3,0), 'red':('#a30a0c',.15,0,0), 'amber':('#d9770c',.18,0,0), 'mirror':('#dfe7ee',.03,1,0),
 'plate':('#f2f2ee',.5,0,0), 'ink':('#111111',.6,0,0), 'white':('#f1f0ec',.45,0,0), 'yellow':('#f0b90b',.4,0,0), 'orange':('#ef5a12',.55,0,0), 'green':('#1f5a38',.5,0,0), 'blue':('#1d5fae',.45,0,0), 'dred':('#a81d1a',.45,0,0), 'glow':('#fff4d8',.4,0,4),
}
LO=False  # low-detail pass for parked bikes
def lin(h): h=h.lstrip('#'); return tuple((c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4) for c in (int(h[i:i+2],16)/255 for i in (0,2,4)))
def mat(n):
    m=bpy.data.materials.get(n)
    if m: return m
    m=bpy.data.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; v=MATS.get(n)
    if v:
        b.inputs['Base Color'].default_value=(*lin(v[0]),1); b.inputs['Roughness'].default_value=v[1]; b.inputs['Metallic'].default_value=v[2]
        if v[3]: b.inputs['Emission Color'].default_value=(*lin(v[0]),1); b.inputs['Emission Strength'].default_value=v[3]
    return m
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
def obj(bm, m, sub=0, smooth=True, ang=38, bevel=0):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); me=bpy.data.meshes.new('m'); bm.to_mesh(me); bm.free(); o=bpy.data.objects.new('m',me); bpy.context.scene.collection.objects.link(o); me.materials.append(mat(m))
    if bevel: x=o.modifiers.new('b','BEVEL'); x.width=bevel; x.segments=2; x.limit_method='ANGLE'; x.angle_limit=math.radians(40)
    if sub: x=o.modifiers.new('s','SUBSURF'); x.levels=x.render_levels=sub
    for p in me.polygons: p.use_smooth=smooth
    if smooth: me.set_sharp_from_angle(angle=math.radians(ang))
    if bevel or sub:
        dg=bpy.context.evaluated_depsgraph_get(); n=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data=n
        if smooth:
            for p in n.polygons: p.use_smooth=True
            n.set_sharp_from_angle(angle=math.radians(ang+8))
    return o
def T(o, loc=(0,0,0), rot=(0,0,0), sc=(1,1,1)):
    if o is None: return None
    from mathutils import Euler
    o.data.transform(Matrix.Translation(loc)@Euler([math.radians(a) for a in rot]).to_matrix().to_4x4()@Matrix.Diagonal((*sc,1)))
    if sc[0]*sc[1]*sc[2]<0: o.data.flip_normals()
    return o
def box(size, loc, m, bevel=.006, rot=(0,0,0)):
    if LO: bevel=0
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.scale(bm,vec=size,verts=bm.verts); return T(obj(bm,m,bevel=bevel),loc,rot)
def cyl(r,h,loc,m,rot=(0,0,0),r2=None,n=20,bevel=0):
    if LO: n,bevel=max(6,n//2),0
    bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=n,radius1=r,radius2=r if r2 is None else r2,depth=h); return T(obj(bm,m,bevel=bevel),loc,rot)
def ball(r,loc,m,sc=(1,1,1),rot=(0,0,0),u=20,v=12):
    if LO: u,v=8,5
    bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=u,v_segments=v,radius=r); return T(T(obj(bm,m,ang=80),sc=sc),loc,rot)
def torus(R,r,loc,m,rot=(0,0,0),n=32,k=8,arc=360,sq=1):
    if LO: n,k=max(8,n//3),max(4,k//3)
    bm=bmesh.new(); rings=[]; full=arc>=360; c=n if full else n+1
    for i in range(c):
        a=math.radians(arc)*i/n; rings.append([bm.verts.new(((R+r*math.cos(b))*math.cos(a),(R+r*math.cos(b))*math.sin(a),sq*r*math.sin(b))) for b in (2*math.pi*j/k for j in range(k))])
    for i in range(n if full else n):
        A,B=rings[i],rings[(i+1)%c]
        for j in range(k): bm.faces.new((A[j],B[j],B[(j+1)%k],A[(j+1)%k]))
    if not full: bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    return T(obj(bm,m,ang=70),loc,rot)
def smoothpts(p,s=5):
    P=[Vector(x) for x in p]; o=[]
    for i in range(len(P)-1):
        a,b,c,d=P[max(0,i-1)],P[i],P[i+1],P[min(len(P)-1,i+2)]
        for k in range(s): t=k/s; o.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3))
    return o+[P[-1]]
def tube(p,r,m,k=8,s=5,curve=True):
    if LO: k,s=4,2
    P=smoothpts(p,s) if curve and len(p)>2 else [Vector(x) for x in p]; bm=bmesh.new(); rings=[]; up=None; n=len(P)
    for i,q in enumerate(P):
        d=(P[min(n-1,i+1)]-P[max(0,i-1)]).normalized()
        if up is None: up=d.orthogonal().normalized()
        x=(up-d*up.dot(d)).normalized(); up=x; y=d.cross(x); rr=r(i/(n-1)) if callable(r) else r
        rings.append([bm.verts.new(q+x*rr*math.cos(a)+y*rr*math.sin(a)) for a in (2*math.pi*j/k for j in range(k))])
    for A,B in zip(rings,rings[1:]):
        for j in range(k): bm.faces.new((A[j],A[(j+1)%k],B[(j+1)%k],B[j]))
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1]); return obj(bm,m,ang=50)
def loft(sec, m, k=16, e=2.6, sub=1, x=0, close=True, flat=0):
    if LO: k=8 if sub else 8
    """sec: list of (y, z, halfwidth, halfheight, tiltdeg[, exponent[, xoff]]). Rings lie in the plane spanned by X and the tilted Z."""
    bm=bmesh.new(); rings=[]
    for s in sec:
        y,z,w,h,t=s[:5]; ex=s[5] if len(s)>5 and s[5] else e; xo=s[6] if len(s)>6 else 0; a=math.radians(t); ring=[]
        for j in range(k):
            b=2*math.pi*(j+.5)/k; c,sn=math.cos(b),math.sin(b); px=math.copysign(abs(c)**(2/ex),c)*w; pz=math.copysign(abs(sn)**(2/ex),sn)*h
            ring.append(bm.verts.new((x+xo+px, y+pz*math.sin(a), z+pz*math.cos(a))))
        rings.append(ring)
    for A,B in zip(rings,rings[1:]):
        for j in range(k): bm.faces.new((A[j],A[(j+1)%k],B[(j+1)%k],B[j]))
    if close:
        for r,f in ((rings[0],1),(rings[-1],0)):
            c=bm.verts.new(sum((v.co for v in r),Vector())/k)
            for j in range(k): bm.faces.new((c,r[(j+1)%k],r[j]) if f else (c,r[j],r[(j+1)%k]))
    return obj(bm,m,sub=sub,ang=60)
def text(s,size,loc,m,rot=(90,0,0),d=.004,font='Poppins-Bold.ttf'):
    if LO: return None
    c=bpy.data.curves.new('t','FONT'); c.body=s; c.size=size; c.extrude=d/2; c.align_x='CENTER'; c.align_y='CENTER'; c.resolution_u=2; p='/usr/share/fonts/truetype/google-fonts/'+font; c.font=bpy.data.fonts.load(p,check_existing=True)
    o=bpy.data.objects.new('t',c); bpy.context.scene.collection.objects.link(o); dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o); n=bpy.data.objects.new('m',me); bpy.context.scene.collection.objects.link(n); me.materials.clear(); me.materials.append(mat(m)); return T(n,loc,rot)
def node(name, parts, origin=(0,0,0), parent=None):
    bpy.ops.object.select_all(action='DESELECT'); parts=[p for p in parts if p]
    for p in parts: p.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]
    if len(parts)>1: bpy.ops.object.join()
    o=parts[0]; o.name=name; o.data.name=name; o.data.transform(Matrix.Translation(-Vector(origin))); o.location=origin
    if parent: o.parent=parent; o.location=Vector(origin)-Vector(parent.get('w',(0,0,0)))
    o['w']=list(origin); return o
def empty(n): o=bpy.data.objects.new(n,None); bpy.context.scene.collection.objects.link(o); o['w']=[0,0,0]; return o
def mirror(fn): return fn(1)+fn(-1)
def boxuv(o, s=1.0):
    """World-scale box projection: 1 UV unit = s metres."""
    me=o.data; uv=me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        n=p.normal; ax=max(range(3),key=lambda i:abs(n[i]))
        for li in p.loop_indices:
            c=me.vertices[me.loops[li].vertex_index].co+o.location; uv.data[li].uv=((c.y,c.z) if ax==0 else (c.x,c.z) if ax==1 else (c.x,c.y)); uv.data[li].uv/=s
    return o
def export(path, uv=False):
    for o in bpy.data.objects:
        for k in list(o.keys()): del o[k]
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_apply=True, export_texcoords=uv, export_yup=True, export_animations=False)
    n=sum(len(o.data.polygons) for o in bpy.data.objects if o.type=='MESH'); print(os.path.basename(path), n, 'faces')
