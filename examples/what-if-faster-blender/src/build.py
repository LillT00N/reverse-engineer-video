"""Builds and animates "What if you got faster every second?" in Blender (Cycles), from events.json + audio/timeline.json.
  blender -b -P build.py -- render OUTDIR [start end]   -> OUTDIR/####.png (720x1280, 24 fps)
  blender -b -P build.py -- heads OUT.json              -> per-frame screen positions of heads (for speech bubbles)
  blender -b -P build.py -- still OUT.png T             -> one frame at time T
The runner stays near the origin and the world slides past him (treadmill), so huge speeds need no huge worlds.
Character forward is +X (rotation z = 90°), the camera looks from -Y."""
import bpy, sys, os, math, json, random
import numpy as np
from mathutils import Vector, Euler
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import char as CH
from char import mat, rbox, cyl, uv_sphere, setmat, subsurf, torus, curve_tube, shade

args = sys.argv[sys.argv.index('--') + 1:]; MODE = args[0]
FPS = 24; RES = (576, 1024)
EV = json.load(open(os.path.join(HERE, 'events.json'))); TL = json.load(open(os.path.join(HERE, 'audio/timeline.json')))
MK = EV['marks']
def clamp(x, a=0., b=1.): return max(a, min(b, x))
def lerp(a, b, k): return a + (b - a) * k
def ss(a, b, x): k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k)
def backout(k): c = 2.2; return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2
def mod(a, m): return ((a % m) + m) % m

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; ROOT = S.collection
S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = int(os.environ.get("SPP", 12)); S.cycles.use_denoising = True; S.cycles.denoiser = 'OPENIMAGEDENOISE'
S.cycles.max_bounces = 4; S.cycles.diffuse_bounces = 2; S.cycles.glossy_bounces = 2; S.cycles.transmission_bounces = 2; S.cycles.transparent_max_bounces = 4
S.cycles.use_adaptive_sampling = True; S.cycles.adaptive_threshold = .05
S.render.resolution_x, S.render.resolution_y = RES; S.render.fps = FPS; S.render.use_persistent_data = True
S.render.use_motion_blur = False; S.render.motion_blur_shutter = .35
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Punchy'; S.view_settings.exposure = .25
S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGB'

# ---------------- world / light ----------------
W = bpy.data.worlds.new('w'); S.world = W; W.use_nodes = True; nt = W.node_tree
env = nt.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load('/tmp/assets/kloofendal_48d_partly_cloudy_puresky_2k.hdr')
mapn = nt.nodes.new('ShaderNodeMapping'); tc = nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(tc.outputs['Generated'], mapn.inputs[0]); nt.links.new(mapn.outputs[0], env.inputs[0])
tint = nt.nodes.new('ShaderNodeMix'); tint.data_type = 'RGBA'; tint.blend_type = 'MULTIPLY'; tint.inputs[0].default_value = 0; tint.inputs[7].default_value = (1, 1, 1, 1)
nt.links.new(env.outputs[0], tint.inputs[6]); bg = nt.nodes['Background']; nt.links.new(tint.outputs[2], bg.inputs[0]); bg.inputs[1].default_value = 1.0
WORLD = dict(tint=tint, bg=bg)
def world(kind):
    if kind == 'day': tint.inputs[0].default_value = 0; bg.inputs[1].default_value = 1.0
    elif kind == 'desert': tint.inputs[0].default_value = .55; tint.inputs[7].default_value = (1., .62, .32, 1); bg.inputs[1].default_value = 1.1
    elif kind == 'dusk': tint.inputs[0].default_value = .85; tint.inputs[7].default_value = (.85, .32, .38, 1); bg.inputs[1].default_value = .8
    elif kind == 'space': tint.inputs[0].default_value = 1; tint.inputs[7].default_value = (.0, .0, .0, 1); bg.inputs[1].default_value = 0.
sun_d = bpy.data.lights.new('sun', 'SUN'); sun_d.energy = 4.2; sun_d.angle = math.radians(4); SUN = bpy.data.objects.new('sun', sun_d); ROOT.objects.link(SUN)
SUN.rotation_euler = Euler((math.radians(50), math.radians(-20), math.radians(-35)))
fill_d = bpy.data.lights.new('fill', 'AREA'); fill_d.energy = 600; fill_d.size = 6; FILL = bpy.data.objects.new('fill', fill_d); ROOT.objects.link(FILL)

# ---------------- helpers ----------------
def coll(name):
    c = bpy.data.collections.new(name); ROOT.children.link(c); return c
def empty(name, c, loc=(0, 0, 0)):
    e = bpy.data.objects.new(name, None); e.location = loc; c.objects.link(e); return e
def kid_of(ob, parent): ob.parent = parent; return ob
def plane(name, c, size, loc, m, rot=(0, 0, 0)):
    me = bpy.data.meshes.new(name); import bmesh; bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=.5); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); o.scale = (*size, 1); o.location = loc; o.rotation_euler = rot; c.objects.link(o); setmat(o, m); return o
def tex_mat(name, kind, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree; p = n.nodes['Principled BSDF']; p.inputs['Roughness'].default_value = kw.get('rough', .85)
    tc = n.nodes.new('ShaderNodeTexCoord'); mp = n.nodes.new('ShaderNodeMapping'); n.links.new(tc.outputs['Object'], mp.inputs[0]); mp.inputs['Scale'].default_value = kw.get('scale', (1, 1, 1))
    m['mapping'] = mp.name
    if kind == 'grass' or kind == 'sand':
        nz = n.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 3; nz.inputs['Detail'].default_value = 6; n.links.new(mp.outputs[0], nz.inputs[0])
        r = n.nodes.new('ShaderNodeValToRGB'); n.links.new(nz.outputs[0], r.inputs[0]); a, b = kw['cols']
        r.color_ramp.elements[0].color = (*CH.hexrgb(a), 1); r.color_ramp.elements[1].color = (*CH.hexrgb(b), 1); r.color_ramp.elements[0].position = .35; r.color_ramp.elements[1].position = .7
        n.links.new(r.outputs[0], p.inputs['Base Color'])
    elif kind == 'stripes':   # lane dashes along X: wave texture on X
        wv = n.nodes.new('ShaderNodeTexWave'); wv.wave_type = 'BANDS'; wv.bands_direction = 'X'; wv.inputs['Scale'].default_value = kw.get('freq', 1.); n.links.new(mp.outputs[0], wv.inputs[0])
        r = n.nodes.new('ShaderNodeValToRGB'); r.color_ramp.interpolation = 'CONSTANT'; n.links.new(wv.outputs['Fac'], r.inputs[0])
        r.color_ramp.elements[0].color = (*CH.hexrgb(kw['bg']), 1); r.color_ramp.elements[1].position = .5; r.color_ramp.elements[1].color = (*CH.hexrgb(kw['fg']), 1)
        n.links.new(r.outputs[0], p.inputs['Base Color'])
    elif kind == 'checker':
        ck = n.nodes.new('ShaderNodeTexChecker'); ck.inputs['Scale'].default_value = kw.get('freq', 1.); n.links.new(mp.outputs[0], ck.inputs[0])
        ck.inputs['Color1'].default_value = (*CH.hexrgb(kw['a']), 1); ck.inputs['Color2'].default_value = (*CH.hexrgb(kw['b']), 1); n.links.new(ck.outputs[0], p.inputs['Base Color'])
    return m
WALLS = ['#f6f1e4', '#f6d9a8', '#cfe3f2', '#f3c9c4', '#d6ecc4', '#fff2c8']; ROOFS = ['#d8473a', '#3f5f9a', '#7a4a3a', '#3f8a54', '#e08a2a']
_proto = {}
def proto(key, build):
    if key not in _proto: _proto[key] = build()
    return _proto[key]
def inst(src_list, c, parent, loc, rot=0., sc=1.):
    """linked duplicates of a prototype group (list of objects with local transforms relative to an origin)"""
    out = []
    for o in src_list:
        d = o.copy(); c.objects.link(d); d.parent = parent; d.location = Vector(loc) + Euler((0, 0, rot)).to_matrix() @ (Vector(o['lp']) * sc); d.rotation_euler = (o['lr'][0], o['lr'][1], o['lr'][2] + rot); d.scale = Vector(o['ls']) * sc; out.append(d)
    return out
HID = coll('_protos'); HID.hide_render = True; HID.hide_viewport = True
def P(o, c=HID):
    o['lp'] = tuple(o.location); o['lr'] = tuple(o.rotation_euler); o['ls'] = tuple(o.scale); return o
def house_proto(i):
    wall, roof = WALLS[i % len(WALLS)], ROOFS[i % len(ROOFS)]; L = []
    b = rbox('h_wall%d' % i, HID, (4, 3, 2.8), .04, 3); b.location = (0, 0, 1.4); setmat(b, mat('wall' + wall, wall, .8)); L.append(P(b))
    import bmesh
    me = bpy.data.meshes.new('roof%d' % i); bm = bmesh.new(); vs = [bm.verts.new(v) for v in [(-2.4, -1.8, 0), (2.4, -1.8, 0), (0, -1.8, 1.7), (-2.4, 1.8, 0), (2.4, 1.8, 0), (0, 1.8, 1.7)]]
    for f in [(0, 1, 2), (5, 4, 3), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)]: bm.faces.new([vs[k] for k in f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(me); bm.free(); r = bpy.data.objects.new('roof%d' % i, me); HID.objects.link(r); r.location = (0, 0, 2.8); setmat(r, mat('roof' + roof, roof, .55))
    bv = r.modifiers.new('b', 'BEVEL'); bv.width = .06; bv.segments = 2; L.append(P(r))
    d = rbox('door%d' % i, HID, (.8, .12, 1.5), .1); d.location = (0, -1.5, .75); setmat(d, mat('door', '#7a4a2a', .6)); L.append(P(d))
    for wx in (-1.25, 1.25):
        w = rbox('win%d%s' % (i, wx), HID, (.9, .1, .8), .1); w.location = (wx, -1.52, 1.6); setmat(w, mat('glass', '#9fd0ee', .08, .1)); w['win'] = 1; L.append(P(w))
        f = rbox('frame%d%s' % (i, wx), HID, (1.02, .08, .92), .1); f.location = (wx, -1.49, 1.6); setmat(f, mat('wfr', '#ffffff', .5)); L.append(P(f))
    ch = rbox('chim%d' % i, HID, (.4, .4, .9), .1); ch.location = (1.2, .5, 3.6); setmat(ch, mat('brick', '#a4503a', .8)); L.append(P(ch))
    return L
def tree_proto(i):
    cols = ['#4f9a45', '#3f8a3a', '#5aa64b']; c = cols[i % 3]; L = []
    t = cyl('trunk%d' % i, HID, .16, 1.8, 16); t.location = (0, 0, .9); setmat(t, mat('bark', '#7a5230', .8)); L.append(P(t))
    for k, (dx, dz, r) in enumerate([(0, 2.4, 1.1), (.55, 2.0, .75), (-.5, 2.1, .7), (.1, 3.0, .7)]):
        s = uv_sphere('leaf%d%d' % (i, k), HID, 24, 16); s.location = (dx, 0, dz); s.scale = (r, r, r * .92); setmat(s, mat('leaf' + c, c, .6)); L.append(P(s))
    return L
def cactus_proto():
    m = mat('cactus', '#3f8a4a', .6); L = []
    for (x, z, sx, sz, ry) in [(0, 1.5, .35, 1.6, 0), (.55, 1.9, .2, .6, -.9), (-.5, 2.2, .2, .5, .9)]:
        o = uv_sphere('cac', HID, 24, 16); o.location = (x, 0, z); o.scale = (sx, sx, sz); o.rotation_euler = (0, ry, 0); setmat(o, m); L.append(P(o))
    return L

class Strip:
    """three tiles of length L that slide along X"""
    def __init__(s, c, L, fill): s.L = L; s.tiles = []
    def add(s, e): s.tiles.append(e)
    def slide(s, off):
        for i, e in enumerate(s.tiles): e.location.x = (i - 1) * s.L - mod(off, s.L)
SETS = {}
def make_strip(c, name, L, fill):
    st = Strip(c, L, fill)
    for k in range(3):
        e = empty('%s_tile%d' % (name, k), c); fill(c, e, random.Random(7)); st.add(e)
    return st
def ground(c, m, z=0., size=(400, 400)):
    g = plane('ground', c, size, (0, 0, z), m); return g

# ---------------- sets ----------------
def street_set(name):
    c = coll(name); g = ground(c, tex_mat('grass', 'grass', cols=('#5aa63c', '#7fc455'), scale=(.3, .3, .3)))
    road = plane('road', c, (300, 5.2), (0, -.9, .01), tex_mat('road', 'stripes', bg='#5d6068', fg='#5d6068', freq=1))
    dash = plane('dashes', c, (300, .16), (0, -.9, .02), tex_mat('dash', 'stripes', bg='#5d6068', fg='#f4f1e8', freq=.25, scale=(1, 1, 1)))
    walk = plane('walk', c, (300, 3), (0, 3.2, .03), tex_mat('walk', 'checker', a='#dcd8d0', b='#cfcac1', freq=.5))
    curb = rbox('curb', c, (300, .3, .2), .3); curb.location = (0, 1.7, .08); setmat(curb, mat('curb', '#e9e4d8', .7))
    def fill(c, e, r):
        for i in range(6): inst(proto('house%d' % ((i + 2) % 6), lambda i=i: house_proto((i + 2) % 6)), c, e, (-24 + i * 8 + 2, 9, 0))
        for i in range(8): j = i % 3; inst(proto('tree%d' % j, lambda j=j: tree_proto(j)), c, e, (-24 + i * 6 + r.random() * 2, 15 + r.random() * 3, 0), sc=1.3)
        for i in range(6): j = (i + 1) % 3; inst(proto('tree%d' % j, lambda j=j: tree_proto(j)), c, e, (-24 + i * 8 + 6, 5.6, 0), sc=.7)
        for i in range(4): lp = cyl('lamp', c, .06, 3.2, 12); lp.parent = e; lp.location = (-24 + i * 12, 2.2, 1.6); setmat(lp, mat('pole', '#3a3d44', .4, .6))
    st = make_strip(c, name, 48, fill)
    SETS[name] = dict(c=c, strips=[st], uvs=[(road, 1.), (dash, 1.), (walk, 1.)], world='day'); return SETS[name]
def park_set():
    c = coll('park'); ground(c, tex_mat('grass2', 'grass', cols=('#62b043', '#86cc5a'), scale=(.3, .3, .3)))
    path = plane('path', c, (300, 3.4), (0, 0, .01), mat('path', '#d8b98a', .9))
    def fill(c, e, r):
        for i in range(14): j = i % 3; inst(proto('tree%d' % j, lambda j=j: tree_proto(j)), c, e, (-30 + i * 4.5 + r.random() * 2, 6 + r.random() * 10, 0), sc=1.2)
        for i in range(5): j = i % 3; inst(proto('tree%d' % j, lambda j=j: tree_proto(j)), c, e, (-30 + i * 12, -7, 0))
        for i in range(8): f = uv_sphere('flower', c, 16, 10); f.parent = e; f.location = (-30 + i * 7.5, 2.4 + r.random(), .2); f.scale = (.25, .25, .2); setmat(f, mat('fl%d' % (i % 3), ['#f2c23a', '#e85a8a', '#ffffff'][i % 3], .6))
    st = make_strip(c, 'park', 60, fill)
    for i in range(5): m_ = uv_sphere('hill', c, 32, 16); m_.location = (-120 + i * 60, 110, -10); m_.scale = (50, 30, 28); setmat(m_, mat('hill', '#7fb873', .9))
    SETS['park'] = dict(c=c, strips=[st], uvs=[], world='day'); return SETS['park']
def track_set():
    c = coll('track'); ground(c, tex_mat('grass3', 'grass', cols=('#4f9a3c', '#6bb84c'), scale=(.3, .3, .3)))
    tr = plane('trackbg', c, (300, 7), (0, .6, .01), mat('trackc', '#d0573a', .8))
    lines = [plane('lane%d' % k, c, (300, .08), (0, -2.6 + k * 1.6, .02), mat('lane', '#f4f1e8', .6)) for k in range(5)]
    cols = ['#e53a2f', '#2f62b8', '#f2c23a', '#ffffff', '#4b8a4f', '#f07f2a', '#7b4bc4']; skins = ['#f2c29a', '#e0a46e', '#b77748', '#7a4a2c']
    def fill(c, e, r):
        for row in range(6):
            st = rbox('step', c, (40, 1.4, .9), .05); st.parent = e; st.location = (0, 9 + row * 1.35, .45 + row * .9); setmat(st, mat('step%d' % (row % 2), ['#a7b1c2', '#97a1b3'][row % 2], .8))
            for i in range(24):
                x = -20 + i * (40 / 24) + r.random() * .6; y = 9 + row * 1.35; z = 1.1 + row * .9
                b = rbox('fan', c, (.55, .45, .55), .35); b.parent = e; b.location = (x, y, z + .2); setmat(b, mat('fan' + cols[i * 7 % 7 if False else r.randrange(7)], cols[r.randrange(7)], .7))
                h = uv_sphere('fanh', c, 16, 10); h.parent = e; h.location = (x, y, z + .7); h.scale = (.27, .27, .3); setmat(h, mat('fs' + skins[r.randrange(4)], skins[r.randrange(4)], .6, sss=.1))
        bd = rbox('board', c, (40, .2, 1.1), .1); bd.parent = e; bd.location = (0, 7.9, .9); setmat(bd, mat('board', '#2f62b8', .5))
    st = make_strip(c, 'track', 40, fill)
    SETS['track'] = dict(c=c, strips=[st], uvs=[], world='day'); return SETS['track']
def highway_set():
    c = coll('highway'); ground(c, tex_mat('grass4', 'grass', cols=('#5aa63c', '#7fc455'), scale=(.3, .3, .3)))
    rd = plane('hroad', c, (300, 9), (0, 1.5, .01), mat('asph', '#5d6068', .85))
    d1 = plane('hd1', c, (300, .14), (0, 1.5, .02), tex_mat('hdash', 'stripes', bg='#5d6068', fg='#f4f1e8', freq=.25))
    y1 = plane('hy', c, (300, .1), (0, 3.4, .02), mat('yel', '#f2c23a', .6))
    def fill(c, e, r):
        for i in range(20): p = rbox('post', c, (.12, .12, 1), .2); p.parent = e; p.location = (-20 + i * 2, 6.3, .5); setmat(p, mat('steel', '#c9ccd2', .3, .7))
        rail = rbox('rail', c, (40, .1, .3), .3); rail.parent = e; rail.location = (0, 6.3, .9); setmat(rail, mat('steel', '#c9ccd2', .3, .7))
        for i in range(9): j = i % 3; inst(proto('tree%d' % j, lambda j=j: tree_proto(j)), c, e, (-20 + i * 5 + r.random() * 2, 12 + r.random() * 8, 0), sc=1.2)
    st = make_strip(c, 'highway', 40, fill)
    for i in range(6):
        mm = bpy.data.meshes.new('mtn'); import bmesh; bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=18, radius2=0, depth=18); bm.to_mesh(me := mm); bm.free()
        o = bpy.data.objects.new('mtn', mm); c.objects.link(o); o.location = (-110 + i * 40, 120, 8); setmat(o, mat('mtn', '#8a9cb5', .9))
    car = make_car(c, '#2f62b8')
    SETS['highway'] = dict(c=c, strips=[st], uvs=[(d1, 1.)], world='day', car=car); return SETS['highway']
def make_car(c, col):
    e = empty('car', c); body = mat('carbody', col, .25, .3, coat=1.)
    b = rbox('cbody', c, (4.4, 2.0, 1.0), .35); b.parent = e; b.location = (0, 0, .85); setmat(b, body); subsurf(b, 1)
    t = rbox('ctop', c, (2.4, 1.8, .95), .35); t.parent = e; t.location = (-.25, 0, 1.65); setmat(t, body); subsurf(t, 1)
    g = rbox('cglass', c, (2.25, 1.84, .7), .3); g.parent = e; g.location = (-.25, 0, 1.68); setmat(g, mat('cglass', '#a8d8f0', .05, .2, alpha=.35)); g.visible_shadow = False
    for x in (-1.4, 1.4):
        for y in (-1, 1):
            w = cyl('wheel', c, .45, .3, 32); w.parent = e; w.location = (x, y * .95, .45); w.rotation_euler = (math.pi / 2, 0, 0); setmat(w, mat('tyre', '#1c1c1f', .7))
            h = cyl('hub', c, .2, .32, 24); h.parent = e; h.location = (x, y * .96, .45); h.rotation_euler = (math.pi / 2, 0, 0); setmat(h, mat('hub', '#c9ccd2', .3, .8))
    for y in (-.6, .6): l = uv_sphere('hl', c, 16, 10); l.parent = e; l.location = (2.2, y, .95); l.scale = (.08, .2, .14); setmat(l, mat('hl', '#fff6c0', .2, emit=('#fff6c0', 3)))
    return e
def desert_set(name, wk):
    c = coll(name); ground(c, tex_mat('sand' + name, 'sand', cols=('#d9a35a', '#efc27e'), scale=(.3, .3, .3)))
    road = plane('droad', c, (300, 4), (0, -.2, .01), mat('asph2', '#6a645c', .85)); dash = plane('ddash', c, (300, .14), (0, -.2, .02), tex_mat('ddash', 'stripes', bg='#6a645c', fg='#f4f1e8', freq=.25))
    def fill(c, e, r):
        for i in range(7): inst(proto('cactus', cactus_proto), c, e, (-25 + i * 7 + r.random() * 3, 5 + r.random() * 12, 0), sc=.8 + r.random() * .7)
        for i in range(7): rk = rbox('rock', c, (1.2, 1, .7), .45); rk.parent = e; rk.location = (-25 + i * 7 + 3, 3 + r.random() * 4, .3); setmat(rk, mat('rock', '#c98a5c', .9)); subsurf(rk, 1)
    st = make_strip(c, name, 50, fill)
    for i in range(6): m_ = rbox('mesa', c, (22, 10, 10 + (i % 3) * 3), .08); m_.location = (-100 + i * 40, 110, 4); setmat(m_, mat('mesa%d' % (i % 2), ['#c9774a', '#b8693f'][i % 2], .9))
    SETS[name] = dict(c=c, strips=[st], uvs=[(dash, 1.)], world=wk); return SETS[name]
def space_set():
    c = coll('space'); e = empty('earth', c, (0, 30, -40))
    em = bpy.data.materials.new('earth'); em.use_nodes = True; n = em.node_tree; p = n.nodes['Principled BSDF']
    nz = n.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 2.2; nz.inputs['Detail'].default_value = 8
    r = n.nodes.new('ShaderNodeValToRGB'); r.color_ramp.interpolation = 'CONSTANT'; r.color_ramp.elements[0].color = (*CH.hexrgb('#1f6fc6'), 1); r.color_ramp.elements[1].position = .55; r.color_ramp.elements[1].color = (*CH.hexrgb('#4f9a45'), 1)
    n.links.new(nz.outputs[0], r.inputs[0]); n.links.new(r.outputs[0], p.inputs['Base Color']); p.inputs['Roughness'].default_value = .6
    ea = uv_sphere('earthball', c, 96, 64); ea.parent = e; ea.scale = (30, 30, 30); ea.data.materials.append(em)
    at = uv_sphere('atmo', c, 64, 32); at.parent = e; at.scale = (31.3, 31.3, 31.3); setmat(at, mat('atmo', '#8fd0ff', .5, alpha=.2, emit=('#8fd0ff', .6))); at.visible_shadow = False
    stars = []
    rr = random.Random(3)
    for i in range(260):
        s_ = uv_sphere('star', c, 8, 6); a = rr.random() * 2 * math.pi; b = rr.uniform(-.6, 1.2); R_ = 150
        s_.location = (R_ * math.cos(a) * math.cos(b), R_ * math.sin(a) * math.cos(b) + 60, R_ * math.sin(b)); s_.scale = [rr.uniform(.15, .45)] * 3; setmat(s_, mat('star', '#ffffff', .5, emit=('#ffffff', 6))); s_.visible_shadow = False
    SETS['space'] = dict(c=c, strips=[], uvs=[], world='space', earth=e); return SETS['space']
def tunnel_set():
    c = coll('tunnel'); rr = random.Random(77); streaks = []
    for i in range(220):
        a = rr.random() * 2 * math.pi; rad = 3 + rr.random() * 14
        s_ = cyl('streak', c, .04, 1, 6); s_.rotation_euler = (math.pi / 2, 0, 0); col = ['#ffffff', '#bfe3ff', '#9fc6ff', '#e6d0ff'][i % 4]; setmat(s_, mat('str' + col, col, .5, emit=(col, 8))); s_.visible_shadow = False
        s_['a'] = a; s_['rad'] = rad; s_['y0'] = rr.random() * 120; streaks.append(s_)
    for i in range(160):
        s_ = uv_sphere('tstar', c, 8, 6); s_.location = (rr.uniform(-60, 60), 80, rr.uniform(-40, 60)); s_.scale = [rr.uniform(.1, .3)] * 3; setmat(s_, mat('star', '#ffffff', .5, emit=('#ffffff', 6)))
    SETS['tunnel'] = dict(c=c, strips=[], uvs=[], world='space', streaks=streaks); return SETS['tunnel']

# ---------------- characters ----------------
CHC = coll('chars')
KID_O = dict(outfit='hoodie', suit='#ff7a1a', pants='#2c3e6e', shoe='#f4f4f4', sole='#e53a2f', skin='#e0a46e', hair='#2b1a10', hair_style='short', cap=True, cap_col='#2f62b8', cap_logo='#ffd23f', eye='#6b4a2a', wrinkles=False, jowl=.5)
kid = CH.make_char('kid', KID_O, CHC)
sp = CH.make_char('sp', dict(outfit='track', suit='#23a39a', pants='#1a1a1a', shoe='#ffd23f', skin='#7a4a2c', hair='#151010', hair_style='curly', eye='#3a2a1a', wrinkles=False, jowl=.4), CHC)
dr = CH.make_char('dr', dict(outfit='suit', suit='#3a3a44', tie='#d8262c', skin='#f2c29a', hair='#7a4a22', hair_style='side', eye='#4f86c6'), CHC)
n1 = CH.make_char('n1', dict(outfit='suit', suit='#1e2a55', tie='#2f7fd8', skin='#f6d5bd', hair='#9a9a9a', hair_style='swoop', eye='#4f86c6', belly=1.3, glasses=True, pin='#d8262c'), CHC)
x2 = CH.make_char('x2', dict(outfit='hoodie', suit='#7b4bc4', pants='#2b2b33', shoe='#2b2118', sole='#f4f4f4', skin='#f2c29a', hair='#c98a3a', hair_style='short', cap=True, cap_col='#d8262c', cap_logo='#ffffff', eye='#4f86c6', wrinkles=False, jowl=.4), CHC)
CHARS = dict(kid=kid, sp=sp, dr=dr, n1=n1, x2=x2)
def char_objs(C): return [C.arm] + [o for o in bpy.data.objects if o.parent == C.arm or (o.parent and o.parent.parent == C.arm)]
CH_OBJS = {k: char_objs(v) for k, v in CHARS.items()}
def show_char(k, on):
    for o in CH_OBJS[k]:
        if o.name.endswith('mouthcut'): continue
        o.hide_render = not on

# ---------------- props ----------------
PROPS = coll('props')
def stopwatch(name):
    e = empty(name, PROPS)
    b = cyl(name + 'body', PROPS, 1.15, .35, 64); b.parent = e; b.rotation_euler = (math.pi / 2, 0, 0); setmat(b, mat('chrome', '#d8dbe2', .18, .9)); bv = b.modifiers.new('b', 'BEVEL'); bv.width = .08; bv.segments = 3
    f = cyl(name + 'face', PROPS, 1., .02, 64); f.parent = e; f.location = (0, -.18, 0); f.rotation_euler = (math.pi / 2, 0, 0); setmat(f, mat('wface', '#fffdf6', .4))
    for i in range(12):
        a = i / 12 * 2 * math.pi; tk = rbox(name + 'tick', PROPS, (.05, .02, .16 if i % 3 else .26), .3); tk.parent = e; tk.location = (math.sin(a) * .82, -.2, math.cos(a) * .82); tk.rotation_euler = (0, a, 0); setmat(tk, mat('ink', '#2b2118', .5))
    k = cyl(name + 'knob', PROPS, .2, .3, 24); k.parent = e; k.location = (0, 0, 1.32); setmat(k, mat('chrome', '#d8dbe2', .18, .9))
    bt = cyl(name + 'btn', PROPS, .3, .14, 24); bt.parent = e; bt.location = (0, 0, 1.52); setmat(bt, mat('red', '#e53a2f', .4))
    hand = empty(name + 'hand', PROPS); hand.parent = e; hand.location = (0, -.22, 0)
    h = rbox(name + 'needle', PROPS, (.07, .03, .85), .3); h.parent = hand; h.location = (0, 0, .38); setmat(h, mat('red', '#e53a2f', .4))
    cc = cyl(name + 'pin', PROPS, .08, .06, 16); cc.parent = hand; cc.rotation_euler = (math.pi / 2, 0, 0); setmat(cc, mat('ink', '#2b2118', .5))
    e['hand'] = hand.name; return e
STOP = stopwatch('stopA')
def kids(e): return [o for o in bpy.data.objects if o.parent == e or (o.parent and o.parent.parent == e) or (o.parent and o.parent.parent and o.parent.parent.parent == e)]
def show_group(e, on):
    e.hide_render = not on
    for o in kids(e): o.hide_render = not on
PUFFS = []
for i in range(14):
    p = uv_sphere('puff', PROPS, 24, 16); setmat(p, mat('smoke', '#d9d4cc', 1., alpha=.6)); p.visible_shadow = False; PUFFS.append(p)
SPLATS = []
rr = random.Random(5)
for i in range(len(EV['splats'])):
    s_ = uv_sphere('splat', PROPS, 16, 10); s_.scale = (.06, .02, .045); setmat(s_, mat('splat', '#9bd13a', .3)); CH.par_bone(s_, kid, 'head')
    s_.location = (rr.uniform(-.18, .18), -.44, 2.08 + rr.uniform(-.15, .1)); SPLATS.append(s_)
BUGS = []
for i in range(len(EV['splats'])): b = uv_sphere('bug', PROPS, 12, 8); b.scale = (.07, .05, .05); setmat(b, mat('bug', '#2a1a12', .5)); BUGS.append(b)
import bmesh
def cone_obj(name, r, h, m):
    me = bpy.data.meshes.new(name); bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=False, segments=40, radius1=r, radius2=0, depth=h); bmesh.ops.translate(bm, verts=bm.verts[:], vec=(0, 0, h / 2)); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); PROPS.objects.link(o); setmat(o, m); o.visible_shadow = False
    for p in me.polygons: p.use_smooth = True
    return o
VCONE = cone_obj('vcone', 1.5, 3.4, mat('vapor', '#ffffff', .5, alpha=.35, emit=('#ffffff', .5)))
RINGS = []
for i in range(4): r_ = torus('ring', PROPS, 1., .05); setmat(r_, mat('ringm%d' % i, '#ffffff', .5, alpha=.8, emit=('#ffffff', 1.5))); r_.visible_shadow = False; RINGS.append(r_)
SHARDS = []
for i in range(40):
    sh = uv_sphere('shard', PROPS, 4, 3); sh.scale = (.12, .03, .1); setmat(sh, mat('glass', '#9fd0ee', .08, .1)); SHARDS.append(sh)
FIRE = [cone_obj('fire%d' % i, .9, 1., mat('fire%d' % i, ['#fff6c0', '#ffb030', '#ff5020'][i], .5, alpha=[.9, .7, .5][i], emit=(['#fff6c0', '#ffb030', '#ff5020'][i], 5))) for i in range(3)]
GLOW_D = bpy.data.lights.new('glow', 'POINT'); GLOW_D.color = (1, .55, .2); GLOW = bpy.data.objects.new('glow', GLOW_D); PROPS.objects.link(GLOW)
QM = bpy.data.curves.new('qm', 'FONT'); QM.body = '?'; QM.extrude = .12; QM.bevel_depth = .03; QM.align_x = 'CENTER'; QMARK = bpy.data.objects.new('qmark', QM); PROPS.objects.link(QMARK); QMARK.data.materials.append(mat('qm', '#ffd23f', .3, emit=('#ffd23f', .4))); QMARK.scale = (2, 2, 2); QMARK.rotation_euler = (math.pi / 2, 0, 0)
for f in ['/home/user/reverse-engineer-video/examples/what-if-faster-blender/src/fonts/Bangers-Regular.ttf']:
    if os.path.exists(f): QM.font = bpy.data.fonts.load(f)
ALL_PROPS = [STOP, VCONE, GLOW, QMARK] + PUFFS + SPLATS + BUGS + RINGS + SHARDS + FIRE

street = street_set('street'); street2 = street_set('street2'); park_set(); track_set(); highway_set(); desert_set('desert', 'desert'); desert_set('dusk', 'dusk'); space_set(); tunnel_set()
SET_OF = dict(intro='street', rule='street', jog='park', track='track', highway='highway', smoke='desert', boom='street', meteor='dusk', escape='street2', light='tunnel', outro='street')

# camera
cam_d = bpy.data.cameras.new('cam'); cam_d.lens = 38; cam_d.sensor_fit = 'VERTICAL'; cam_d.sensor_height = 24; CAM = bpy.data.objects.new('cam', cam_d); ROOT.objects.link(CAM); S.camera = CAM
cam_d.dof.use_dof = True; cam_d.dof.aperture_fstop = 5.6
def camat(pos, look, back=1.0):
    back *= .8; p = Vector(look) + (Vector(pos) - Vector(look)) * back; CAM.location = p; d = Vector(look) - p; CAM.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); cam_d.dof.focus_distance = d.length; CAM['look'] = tuple(look)
# ---------------- helpers per frame ----------------
def talk(id_, t):
    for b in EV['bubbles']:
        if b[3] == id_ and b[0] <= t < b[1]: return .25 + .75 * random.Random(int(t * 12) * 7 + len(id_) * 13).random()
    return None
def blink_at(t, seed): return mod(t + seed, 3.1) < .12
def place(C, x, y, z=0., rz=math.pi / 2, sc=1.):
    C.arm.location = (x, y, z); C.arm.rotation_euler = (0, 0, rz); C.arm.scale = (sc, sc, sc)
def slide(setd, off):
    for st in setd['strips']: st.slide(off)
    for (o, k) in setd['uvs']:
        mp = o.active_material.node_tree.nodes.get(o.active_material.get('mapping', '')) if o.active_material else None
        if mp: mp.inputs['Location'].default_value[0] = off * k
def lightfor(kind='day'):
    if kind == 'dusk': SUN.data.color = (1, .62, .4); SUN.data.energy = 3.2
    elif kind == 'desert': SUN.data.color = (1, .9, .75); SUN.data.energy = 4.5
    elif kind == 'space': SUN.data.color = (.95, .97, 1); SUN.data.energy = 4
    else: SUN.data.color = (1, .97, .92); SUN.data.energy = 4.2
def fill_at():
    FILL.location = CAM.location + Vector((-1.5, 0, 1.5)); d = Vector(CAM['look']) - FILL.location; FILL.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()

# ---------------- scenes ----------------
def sc_intro(t, t0, t1):
    slide(SETS['street'], 0); place(kid, 0, 0, rz=math.radians(-15)); fa = MK['s1:faster']
    CH.set_pose(kid, 'shrug' if t > fa else 'stand', t * 3); CH.set_face(kid, 'surprised' if t > fa else 'neutral', talk('K', t), blink_at(t, .3), (.3, .6))
    kid.arm.pose.bones['head'].rotation_euler = (.15, 0, 0)
    show_group(STOP, True); STOP.location = (1.3, 2.0, 3.6); STOP.rotation_euler = (0, 0, math.radians(25)); STOP.scale = (.7,) * 3; bpy.data.objects[STOP['hand']].rotation_euler = (0, t * math.pi * 1.2, 0)
    camat((1.3 - .3 * ss(t0, t0 + 2, t), -6.4 + .6 * ss(t0, t0 + 2, t), 1.9), (.2, 0, 1.75), 1.45)
def sc_rule(t, t0, t1):
    d = t - t0; off = 1.6 * d * d; st = MK['s2:stop']; ga = MK['s2:gain']; running = t > st - .2; slide(SETS['street'], off); place(kid, 0, 0)
    CH.set_pose(kid, 'jog' if running else 'walk', d * 11 if running else 2.4 * d * d + d * 4); CH.set_face(kid, 'shout' if running else ('surprised' if t > ga else 'happy'), talk('K', t), blink_at(t, .3))
    tick = sum(1 for x in EV['ticks'] if t >= x); show_group(STOP, True); STOP.location = (1.8, 2.4, 3.8); STOP.rotation_euler = (0, 0, math.radians(30)); STOP.scale = (.7,) * 3
    bpy.data.objects[STOP['hand']].rotation_euler = (0, tick * math.pi / 6, 0)
    camat((3.2, -6.2, 1.9), (.5, 0, 1.45), 1.6)
def sc_jog(t, t0, t1):
    slide(SETS['park'], (t - t0) * 5); place(kid, 0, 0); CH.set_pose(kid, 'jog', t * 10); CH.set_face(kid, 'happy', talk('K', t), blink_at(t, .3))
    camat((3.4 - (t - t0) * .3, -6.0, 1.7), (.4, 0, 1.4), 1.6)
def sc_track(t, t0, t1):
    pa = MK['s4:passed']; slide(SETS['track'], (t - t0) * 11)
    kx = lerp(-1.8, 1.8, ss(t0 + .2, pa + .9, t)); sx = .6 - max(0, t - pa) * 1.3 - lerp(0, .8, ss(t0, pa, t))
    place(kid, kx, -.6); CH.set_pose(kid, 'run', t * 16); CH.set_face(kid, 'shout' if t > MK['s4:fastest'] else 'happy', talk('K', t), blink_at(t, .3))
    show_char('sp', True); place(sp, sx, 1.6); CH.set_pose(sp, 'run', t * 15 + 1); CH.set_face(sp, 'surprised' if t > pa + .2 else 'angry', talk('SP', t))
    camat((3.2, -7.2, 1.8), (.5, .4, 1.3), 1.6)
def sc_highway(t, t0, t1):
    slide(SETS['highway'], (t - t0) * 24); place(kid, .9, -1.2); CH.set_pose(kid, 'run', t * 20); CH.set_face(kid, 'sad' if t > MK['s5:cars'] else 'happy', talk('K', t), blink_at(t, .3))
    ho = MK['s5:honking']; bob = sum(max(0, 1 - abs(t - h) / .12) * .08 for h in (ho, ho + .32, MK['s5:cars'] + .1))
    car = SETS['highway']['car']; car.location = (-2.4 + math.sin(t * 1.3) * .3, 2.4, bob)
    show_char('dr', True); place(dr, car.location.x - .35, 2.45, .32 + bob, sc=.62); CH.set_pose(dr, 'sit', t * 5); CH.set_face(dr, 'angry', talk('DR', t))
    pb = dr.arm.pose.bones; pb['arm.R'].rotation_euler = (-(1.3 + math.sin(t * 9) * .35), 0, .2)
    camat((4.2, -8.4, 2.1), (-.2, .6, 1.3), 1.55)
def sc_smoke(t, t0, t1):
    slide(SETS['desert'], (t - t0) * 32); place(kid, .4, -.4); sm = MK['s6:smoking']; hurt = sum(1 for x in EV['splats'] if t >= x)
    CH.set_pose(kid, 'run', t * 24); CH.set_face(kid, 'sad' if hurt else 'happy', talk('K', t), blink_at(t, .3))
    if hurt: kid.arm.pose.bones['head'].rotation_euler = (0, math.sin(t * 20) * .05, 0)
    for i, p in enumerate(PUFFS):
        age = mod(t * 3 + i / len(PUFFS), 1); p.hide_render = not (t > sm); p.location = (.4 - age * 4.5, -.4 + math.sin(i * 7) * .2, .2 + age * .9); p.scale = [.2 + age * .7] * 3
        p.active_material = mat('smoke%d' % int(age * 8), '#d9d4cc', 1., alpha=max(.02, (1 - age) * .5))
    bpy.context.view_layer.update()
    for i, (s_, b) in enumerate(zip(SPLATS, BUGS)):
        ts = EV['splats'][i]; s_.hide_render = not (t >= ts); a = t - ts
        b.hide_render = not (-.3 < a < 0)
        if not b.hide_render: k = 1 + a / .3; tgt = s_.matrix_world.translation; b.location = (lerp(tgt.x + 6, tgt.x, k), tgt.y, lerp(tgt.z + .6, tgt.z, k))
    camat((3.6, -6.6, 2.0), (.2, 0, 1.4), 1.6)
def sc_boom(t, t0, t1):
    sb = MK['s7:sound']; sh = MK['s7:shatters'] - .2; A = t < sb; slide(SETS['street'], (min(t, sb) - t0) * 50)
    kx = 0 if A else (t - sb) * 80; place(kid, kx, 0); CH.set_pose(kid, 'run', t * 28); CH.set_face(kid, 'shout')
    if not A and kx > 14: show_char('kid', False)
    VCONE.hide_render = not A; VCONE.location = (kx + .9, 0, 1.3); VCONE.rotation_euler = (0, -math.pi / 2, 0); k = ss(t0 + .4, sb, t); VCONE.scale = (1 + .4 * k, 1 + .4 * k, 1)
    VCONE.active_material = mat('vapor%d' % int(k * 6), '#ffffff', .5, alpha=.05 + .3 * k, emit=('#ffffff', .5))
    for i, r_ in enumerate(RINGS):
        a = t - sb - i * .12; r_.hide_render = not (not A and 0 < a < 1.2); r_.location = (.5, 0, 1.3); r_.rotation_euler = (0, math.pi / 2, 0); r_.scale = [1 + a * 14] * 3
    broken = (not A) and t > sh
    for o in bpy.data.objects:
        if o.get('win') is not None or (o.name.startswith('win') and o.parent and o.parent.name.startswith('street_tile')):
            o.active_material = mat('broken', '#1d2433', .4) if broken else mat('glass', '#9fd0ee', .08, .1)
    for i, s_ in enumerate(SHARDS):
        a = t - sh; s_.hide_render = not (not A and 0 < a < 1.5)
        if not s_.hide_render: r = random.Random(i * 7 + 1); s_.location = (-6 + r.random() * 12 + a * (r.random() - .5) * 2, 7.4 - r.random() * 1.5, 1.6 + r.random() * 1.4 - a * a * 6 + a * 1.5 * r.random()); s_.rotation_euler = (a * 9 + i, a * 7, i)
    on = (not A) and t > sh - .5; show_char('n1', on)
    if on: place(n1, -1.2, 2.6, rz=math.radians(-15)); CH.set_pose(n1, 'argue' if t > sh else 'stand', t * 5); CH.set_face(n1, 'shout' if t > sh else 'neutral', talk('N1', t))
    camat((3.4, -7.4, 2.0), (.2, .6, 1.4), 1.6)
def sc_meteor(t, t0, t1):
    gl = MK['s8:glow']; heat = ss(t0, gl + .2, t); slide(SETS['dusk'], (t - t0) * 75); place(kid, .4, -.3); CH.set_pose(kid, 'run', t * 30); CH.set_face(kid, 'shout', talk('K', t))
    for i, f in enumerate(FIRE):
        f.hide_render = heat < .01; f.rotation_euler = (0, -math.pi / 2, 0); f.location = (.4 - .1 - i * .15, -.3, 1.25 + math.sin(t * 40 + i) * .05)
        f.scale = (.55 + i * .15, .55 + i * .15, (3.2 + i * 1.2) * max(heat, .01) * (1 + .08 * math.sin(t * 50 + i * 2)))
    GLOW.hide_render = False; GLOW.location = (.6, -.6, 1.2); GLOW_D.energy = 900 * heat
    camat((3.6, -6.8, 2.0), (-.2, 0, 1.4), 1.6)
def sc_escape(t, t0, t1):
    fly = MK['s9:fly'] - .3; k = ss(fly, fly + 1.6, t); k2 = ss(fly + .6, t1, t)
    st = SETS['street2']; slide(st, (t - t0) * 80); set_vis('street2', k < .98); move_set('street2', -k * 40)
    set_vis('space', k > .02); E = SETS['space']['earth']; E.location = (0, 30, lerp(-60, -27, k) - k2 * 2); E.rotation_euler = (0, 0, t * .05); E.scale = [lerp(1, .75, k2)] * 3
    world_mix_day_space(k)
    ky = lerp(0, 3.0, k) + k2 * 1.0; place(kid, .2, 0, ky); CH.set_pose(kid, 'fly' if k > .3 else 'run', t * 30); CH.set_face(kid, 'happy' if k > .3 else 'shout', talk('K', t))
    if k > .3: kid.arm.rotation_euler = (0, -.35 * k, math.pi / 2)
    for i, f in enumerate(FIRE):
        f.hide_render = k < .05; f.location = (.1, 0, ky + .25); f.rotation_euler = (0, math.pi + .35 * k, 0); f.scale = (.35 + i * .12, .35 + i * .12, (1.2 + i * .6) * max(k, .01))
    camat((3.4, -(7.0 + k * 1.5), lerp(2.0, 3.2, k) + ky), (.2, 0, 1.3 + ky * .9), 1.6)
def sc_light(t, t0, t1):
    spm = MK['s10:speed']; stt = 1 + .6 * ss(t0, spm + .3, t)
    for s_ in SETS['tunnel']['streaks']:
        y = 20 - mod(s_['y0'] + (t - t0) * (40 + 120 * ss(t0, spm, t)), 120)
        s_.location = (math.cos(s_['a']) * s_['rad'], y, 1.5 + math.sin(s_['a']) * s_['rad']); s_.scale = (1, 1, 4 + 20 * ss(t0, spm, t))
    place(kid, 0, 0, .6, rz=math.radians(-15)); kid.arm.scale = (1 / math.sqrt(stt), stt, 1 / math.sqrt(stt))
    CH.set_pose(kid, 'run', t * 34); CH.set_face(kid, 'shout', talk('K', t))
    show_group(STOP, True); STOP.location = (1.4, 1.0, 3.3); STOP.rotation_euler = (0, 0, math.radians(25)); STOP.scale = (.6,) * 3; bpy.data.objects[STOP['hand']].rotation_euler = (0, 2.3, 0)
    camat((1.6, -6.5, 2.0), (0, 2, 1.6), 1.4)
def sc_outro(t, t0, t1):
    slide(SETS['street'], 0); tell = MK['s11:tell']; place(kid, -1.0, 0, rz=math.radians(-25)); CH.set_pose(kid, 'cheer', t * 6, jump=True); CH.set_face(kid, 'happy', talk('X1', t))
    show_char('x2', True); place(x2, 1.1, 0, rz=math.radians(25)); CH.set_pose(x2, 'cross' if t < tell else 'argue', t * 5); CH.set_face(x2, 'smug' if t < tell else 'angry', talk('X2', t))
    QMARK.hide_render = not (t > tell); k = backout(clamp((t - tell) / .35)) if t > tell else 0; QMARK.location = (0, .5, 3.4); QMARK.scale = [max(.01, 2 * k)] * 3; QMARK.rotation_euler = (math.pi / 2, 0, math.sin(t * 2) * .3)
    camat((0, -7.4, 1.9), (0, 0, 1.6), 1.35)
SCN = dict(intro=sc_intro, rule=sc_rule, jog=sc_jog, track=sc_track, highway=sc_highway, smoke=sc_smoke, boom=sc_boom, meteor=sc_meteor, escape=sc_escape, light=sc_light, outro=sc_outro)

def set_vis(name, on):
    SETS[name]['c'].hide_render = not on
def move_set(name, z):
    for o in SETS[name]['c'].objects:
        if o.parent is None: o.location.z = o.get('z0', o.location.z) if 'z0' in o else o.location.z
    for o in SETS[name]['c'].objects:
        if o.parent is None:
            if 'z0' not in o: o['z0'] = o.location.z
            o.location.z = o['z0'] + z
def world_mix_day_space(k):
    tint.inputs[0].default_value = k; tint.inputs[7].default_value = (0, 0, 0, 1); bg.inputs[1].default_value = 1 - k * .98
SHAKE = dict(boom=(.35, .7), launch=(.15, .5), splat=(.05, .12), honk=(.04, .1))

def frame(t):
    i = 0
    for j, s_ in enumerate(EV['scenes']):
        if t >= s_[1]: i = j
    name, t0 = EV['scenes'][i]; t1 = EV['scenes'][i + 1][1] if i + 1 < len(EV['scenes']) else EV['duration']
    for k in SETS: set_vis(k, False)
    if 'street2' in SETS: move_set('street2', 0)
    set_vis(SET_OF[name], True); world(SETS[SET_OF[name]]['world']); lightfor(SETS[SET_OF[name]]['world'])
    for k in CHARS: show_char(k, k == 'kid')
    for o in ALL_PROPS:
        if o is STOP: show_group(STOP, False)
        else: o.hide_render = True
    GLOW_D.energy = 0
    kid.arm.scale = (1, 1, 1); kid.arm.rotation_euler = (0, 0, math.pi / 2)
    for o in bpy.data.objects:
        if o.get('win') is not None: o.active_material = mat('glass', '#9fd0ee', .08, .1)
    SCN[name](t, t0, t1)
    # shake + push-in
    sx = sy = 0
    for c in EV['cues']:
        s_ = SHAKE.get(c['type'])
        if not s_: continue
        a = t - c['t']
        if 0 <= a < s_[1]: r = random.Random(int(t * 30) + int(c['t'] * 100)); f = 1 - a / s_[1]; sx += (r.random() - .5) * 2 * s_[0] * f; sy += (r.random() - .5) * 2 * s_[0] * f
    if name in ('highway', 'smoke', 'boom', 'meteor'): r = random.Random(int(t * 24)); sx += (r.random() - .5) * .04; sy += (r.random() - .5) * .04
    push = 1 - .06 * ss(t0, t1, t) - .05 * (1 - ss(t0, t0 + .25, t)); look = Vector(CAM['look'])
    CAM.location = look + (CAM.location - look) * push + Vector((sx, 0, sy)); fill_at()
    return name

def head_screen():
    from bpy_extras.object_utils import world_to_camera_view
    out = {}
    for k, C in CHARS.items():
        if C.arm.hide_render: continue
        p = C.head.matrix_world.translation + Vector((0, 0, .6 * C.arm.scale[2]))
        v = world_to_camera_view(S, CAM, p)
        if v.z > 0: out[k] = (v.x, 1 - v.y)
    return out

def t_of(f): return (f - 1) / FPS
NF = int(EV['duration'] * FPS)
if MODE == 'still':
    t = float(args[2]); frame(t); bpy.context.view_layer.update(); S.render.filepath = args[1]; bpy.ops.render.render(write_still=True)
elif MODE == 'heads':
    H = {}
    for f in range(1, NF + 1):
        frame(t_of(f)); bpy.context.view_layer.update(); H[f] = head_screen()
    json.dump(H, open(args[1], 'w'))
elif MODE == 'render':
    out = args[1]; a = int(args[2]) if len(args) > 2 else 1; b = int(args[3]) if len(args) > 3 else NF
    os.makedirs(out, exist_ok=True)
    STEP = int(os.environ.get('STEP', 1))
    for f in range(a, b + 1):
        if (f - 1) % STEP: continue
        p = os.path.join(out, '%04d.png' % f)
        if os.path.exists(p): continue
        S.frame_set(f); frame(t_of(f)); bpy.context.view_layer.update(); S.render.filepath = p; bpy.ops.render.render(write_still=True)
elif MODE == 'stills':
    os.makedirs(args[1], exist_ok=True)
    for ts in args[2].split(','):
        frame(float(ts)); bpy.context.view_layer.update(); S.render.filepath = os.path.join(args[1], 'f%s.png' % ts); bpy.ops.render.render(write_still=True)
