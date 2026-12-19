import bpy, sys, math, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import char as CH
from mathutils import Vector
args = sys.argv[sys.argv.index('--') + 1:]; out = args[0]; shot = args[1] if len(args) > 1 else 'wide'
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; coll = sc.collection
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; nt = w.node_tree; env = nt.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load('/tmp/assets/studio_small_08_2k.hdr'); nt.links.new(env.outputs[0], nt.nodes['Background'].inputs[0]); nt.nodes['Background'].inputs[1].default_value = .8
# room: blue wall + checker floor
bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0)); fl = bpy.context.object
m = bpy.data.materials.new('floor'); m.use_nodes = True; n = m.node_tree; ck = n.nodes.new('ShaderNodeTexChecker'); ck.inputs['Scale'].default_value = 30; ck.inputs['Color1'].default_value = (1, 1, 1, 1); ck.inputs['Color2'].default_value = (*CH.hexrgb('#5b6fb4'), 1)
n.links.new(ck.outputs[0], n.nodes['Principled BSDF'].inputs['Base Color']); n.nodes['Principled BSDF'].inputs['Roughness'].default_value = .4; fl.data.materials.append(m)
bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 6, 10), rotation=(math.pi / 2, 0, 0)); bpy.context.object.data.materials.append(CH.mat('wall', '#1f4fd8', .7))
bpy.ops.object.light_add(type='AREA', location=(3, -5, 6)); L = bpy.context.object; L.data.energy = 1500; L.data.size = 5; L.rotation_euler = (math.radians(50), 0, math.radians(30))
bpy.ops.object.light_add(type='AREA', location=(-4, -3, 3)); L = bpy.context.object; L.data.energy = 300; L.data.size = 4; L.rotation_euler = (math.radians(70), 0, math.radians(-50))
kid = CH.make_char('kid', dict(outfit='hoodie', suit='#f07f2a', pants='#2c3e6e', shoe='#f4f4f4', sole='#e53a2f', skin='#e0a46e', hair='#2b1a10', hair_style='short', cap=True, cap_col='#2f62b8', cap_logo='#ffd23f', eye='#6b4a2a', wrinkles=False, jowl=.5), coll)
boss = CH.make_char('boss', dict(outfit='suit', suit='#1e2a55', tie='#2f7fd8', skin='#f2c29a', hair='#9a9a9a', hair_style='side', eye='#4f86c6', belly=1.3, pin='#d8262c'), coll)
sp = CH.make_char('sp', dict(outfit='track', suit='#23a39a', pants='#1a1a1a', shoe='#ffd23f', skin='#7a4a2c', hair='#151010', hair_style='curly', eye='#3a2a1a', wrinkles=False, jowl=.4), coll)
kid.arm.location = (0, 0, 0); kid.arm.rotation_euler = (0, 0, math.radians(-20)); boss.arm.location = (-1.9, 1.2, 0); boss.arm.rotation_euler = (0, 0, math.radians(25)); sp.arm.location = (1.9, 1.2, 0); sp.arm.rotation_euler = (0, 0, math.radians(-30))
CH.set_pose(kid, 'run' if shot == 'run' else 'stand', 1.0); CH.set_face(kid, 'happy' if shot != 'run' else 'shout')
CH.set_pose(boss, 'argue', 1.0); CH.set_face(boss, 'shout', talk=.7)
CH.set_pose(sp, 'cross', 0); CH.set_face(sp, 'smug')
bpy.ops.object.camera_add(); cam = bpy.context.object; sc.camera = cam; cam.data.lens = 50
def look(c, p, t):
    c.location = p; d = Vector(t) - Vector(p); c.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
if shot == 'wide' or shot == 'run': look(cam, (1.2, -9.5, 2.2), (0, 0, 1.15))
elif shot == 'kid': look(cam, (.6, -3.0, 2.1), (0, 0, 1.95))
elif shot == 'boss': look(cam, (-1.9 + .2, -2.0, 2.2), (-1.9, 1.2, 2.0))
sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.use_denoising = True; sc.render.resolution_x = 720; sc.render.resolution_y = 1280
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Punchy'
sc.render.filepath = out; bpy.ops.render.render(write_still=True)
