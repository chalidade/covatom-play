"""Renders a scanned tree (Poly Haven, CC0) to a cut-out card. args: gltf out [height]"""
import bpy, sys, math
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=sys.argv[1]); s=bpy.context.scene
obs=[o for o in s.objects if o.type=='MESH']; pts=[o.matrix_world@Vector(c) for o in obs for c in o.bound_box]; mn=[min(p[i] for p in pts) for i in range(3)]; mx=[max(p[i] for p in pts) for i in range(3)]; print('size',[b-a for a,b in zip(mn,mx)],[ (o.name,len(o.data.polygons)) for o in obs])
h=max(mx[2]-mn[2],mx[0]-mn[0]); c=bpy.data.objects.new('c',bpy.data.cameras.new('c')); s.collection.objects.link(c); s.camera=c; c.data.type='ORTHO'; c.data.ortho_scale=h*1.02; c.location=((mn[0]+mx[0])/2,mn[1]-40,mn[2]+h*.51); c.rotation_euler=(math.pi/2,0,0); c.data.clip_end=200
l=bpy.data.objects.new('l',bpy.data.lights.new('l','SUN')); l.data.energy=3.6; l.data.angle=.05; l.data.color=(1,.94,.84); l.rotation_euler=(math.radians(48),0,math.radians(28)); s.collection.objects.link(l)
w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.62,.74,.9,1); w.node_tree.nodes['Background'].inputs[1].default_value=.75
s.render.engine='CYCLES'; s.cycles.samples=24; s.cycles.use_denoising=False; s.cycles.transparent_max_bounces=16; s.cycles.max_bounces=4; s.render.film_transparent=True; s.render.resolution_x=s.render.resolution_y=768; s.view_settings.view_transform='Standard'; s.render.image_settings.color_mode='RGBA'; s.render.filepath=sys.argv[2]; bpy.ops.render.render(write_still=True)
