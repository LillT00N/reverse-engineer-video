"""Chunky toy-style characters for Blender (bpy), built in code:
a sculpted head (brush strokes along the normals of a dense egg: brow ridge, eye sockets, bulbous nose, cheeks, lips,
creases and wrinkles), a boolean-cut mouth with teeth and tongue, eyeballs with lids, ridged hair from curve strands,
a round toy body (suit / hoodie / track top) with mitten hands and shoes, all parented to an armature.
Forward is -Y, up is +Z, ~2.15 units tall. make_char() -> Char; Char.set(pose, phase, face, talk, blink, look)."""
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix, Euler

# ---------------- materials ----------------
_M = {}
def mat(name, col, rough=.5, metal=0., sss=0., coat=0., emit=None, alpha=1.):
    key = (name, col, rough, metal, sss, coat, emit, alpha)
    if key in _M: return _M[key]
    m = bpy.data.materials.new(name); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']
    c = hexrgb(col); p.inputs['Base Color'].default_value = (*c, 1); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal
    if sss: p.inputs['Subsurface Weight'].default_value = sss; p.inputs['Subsurface Radius'].default_value = (1., .35, .2); p.inputs['Subsurface Scale'].default_value = .03
    if coat: p.inputs['Coat Weight'].default_value = coat; p.inputs['Coat Roughness'].default_value = .15
    if emit: p.inputs['Emission Color'].default_value = (*hexrgb(emit[0]), 1); p.inputs['Emission Strength'].default_value = emit[1]
    if alpha < 1: p.inputs['Alpha'].default_value = alpha; m.blend_method = 'BLEND'
    _M[key] = m; return m
def hexrgb(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)
def shade(h, k):
    import colorsys
    h = h.lstrip('#'); r, g, b = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]; hh, l, s = colorsys.rgb_to_hls(r, g, b); l = max(0, min(1, l * (1 + k)))
    r, g, b = colorsys.hls_to_rgb(hh, l, s); return '#%02x%02x%02x' % (int(r * 255), int(g * 255), int(b * 255))

def eye_mat(iris):
    key = ('eye', iris)
    if key in _M: return _M[key]
    m = bpy.data.materials.new('eye'); m.use_nodes = True; nt = m.node_tree; p = nt.nodes['Principled BSDF']; p.inputs['Roughness'].default_value = .08; p.inputs['Coat Weight'].default_value = 1
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'], sep.inputs[0])
    # radial distance from the eye's -Y axis -> iris ring + pupil
    mx = nt.nodes.new('ShaderNodeMath'); mx.operation = 'POWER'; mx.inputs[1].default_value = 2; nt.links.new(sep.outputs['X'], mx.inputs[0])
    mz = nt.nodes.new('ShaderNodeMath'); mz.operation = 'POWER'; mz.inputs[1].default_value = 2; nt.links.new(sep.outputs['Z'], mz.inputs[0])
    ad = nt.nodes.new('ShaderNodeMath'); ad.operation = 'ADD'; nt.links.new(mx.outputs[0], ad.inputs[0]); nt.links.new(mz.outputs[0], ad.inputs[1])
    sq = nt.nodes.new('ShaderNodeMath'); sq.operation = 'SQRT'; nt.links.new(ad.outputs[0], sq.inputs[0])
    front = nt.nodes.new('ShaderNodeMath'); front.operation = 'LESS_THAN'; front.inputs[1].default_value = 0; nt.links.new(sep.outputs['Y'], front.inputs[0])
    ramp = nt.nodes.new('ShaderNodeValToRGB'); cr = ramp.color_ramp; cr.interpolation = 'EASE'
    cr.elements[0].position = .0; cr.elements[0].color = (.005, .005, .008, 1)
    e1 = cr.elements.new(.2); e1.color = (.01, .01, .012, 1)
    e2 = cr.elements.new(.24); e2.color = (*[c * 1.0 for c in hexrgb(iris)], 1)
    e3 = cr.elements.new(.4); e3.color = (*[c * .55 for c in hexrgb(iris)], 1)
    e4 = cr.elements.new(.45); e4.color = (.12, .09, .07, 1)
    cr.elements[-1].position = .5; cr.elements[-1].color = (.92, .92, .9, 1)
    e5 = cr.elements.new(.48); e5.color = (.92, .92, .9, 1)
    nt.links.new(sq.outputs[0], ramp.inputs[0])
    mixc = nt.nodes.new('ShaderNodeMix'); mixc.data_type = 'RGBA'; mixc.inputs[6].default_value = (.92, .92, .9, 1)
    nt.links.new(front.outputs[0], mixc.inputs[0]); nt.links.new(ramp.outputs[0], mixc.inputs[7]); nt.links.new(mixc.outputs[2], p.inputs['Base Color'])
    _M[key] = m; return m

# ---------------- mesh helpers ----------------
def link(o, coll):
    coll.objects.link(o); return o
def new_obj(name, me, coll):
    o = bpy.data.objects.new(name, me); return link(o, coll)
def uv_sphere(name, coll, seg=48, rings=32, r=1.):
    me = bpy.data.meshes.new(name); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    return new_obj(name, me, coll)
def quad_sphere(name, coll, sub=5):
    me = bpy.data.meshes.new(name); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=sub, use_grid_fill=True)
    for v in bm.verts: v.co = v.co.normalized()
    bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    return new_obj(name, me, coll)
def rbox(name, coll, size, bevel=.3, segs=4):
    me = bpy.data.meshes.new(name); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    bmesh.ops.bevel(bm, geom=bm.verts[:] + bm.edges[:], offset=bevel * min(size), segments=segs, affect='EDGES', profile=.5)
    bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    return new_obj(name, me, coll)
def cyl(name, coll, r, h, seg=32, cap=True):
    me = bpy.data.meshes.new(name); bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=cap, segments=seg, radius1=r, radius2=r, depth=h); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    return new_obj(name, me, coll)
def torus(name, coll, R, r, seg=48, mseg=16):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    verts = []
    for i in range(seg):
        a = i / seg * 2 * math.pi; row = []
        for j in range(mseg):
            b = j / mseg * 2 * math.pi; row.append(bm.verts.new(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b))))
        verts.append(row)
    for i in range(seg):
        for j in range(mseg): bm.faces.new((verts[i][j], verts[(i + 1) % seg][j], verts[(i + 1) % seg][(j + 1) % mseg], verts[i][(j + 1) % mseg]))
    bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    return new_obj(name, me, coll)
def subsurf(o, lv=2, render=None):
    m = o.modifiers.new('sub', 'SUBSURF'); m.levels = lv; m.render_levels = render or lv; return m
def setmat(o, m):
    o.data.materials.clear(); o.data.materials.append(m); return o
def curve_tube(name, coll, pts, r, m, taper=None, res=6):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 4; cu.resolution_u = res; cu.use_fill_caps = True
    sp = cu.splines.new('NURBS'); sp.points.add(len(pts) - 1)
    for p, c in zip(sp.points, pts): p.co = (*c, 1)
    sp.use_endpoint_u = True; sp.order_u = min(4, len(pts))
    if taper:
        for p, k in zip(sp.points, taper): p.radius = k
    o = new_obj(name, cu, coll); cu.materials.append(m); return o
def falloff(d, r): return np.exp(-(d / r) ** 2 * 2.2)
def seg_dist(P, a, b):
    a, b = np.array(a), np.array(b); ab = b - a; t = np.clip(((P - a) @ ab) / (ab @ ab), 0, 1); return np.linalg.norm(P - (a + t[:, None] * ab), axis=1)

# ---------------- the sculpted head ----------------
def sculpt_head(coll, skin_m, o):
    h = quad_sphere('head', coll, sub=36)
    me = h.data; P = np.array([v.co[:] for v in me.vertices]) * np.array([.42, .405, .47])
    # broad jaw + jowls, flatter back of head
    low = np.clip(-P[:, 2] / .47, 0, 1); P[:, 0] *= 1 + .16 * low * (o.get('jowl', 1)); P[:, 1] *= 1 + .06 * low
    P[:, 1] = np.where(P[:, 1] > 0, P[:, 1] * .93, P[:, 1])
    N = P / np.linalg.norm(P, axis=1)[:, None]
    disp = np.zeros(len(P))
    def B(c, r, s): disp[:] += s * falloff(np.linalg.norm(P - np.array(c), axis=1), r)
    def L(a, b, r, s): disp[:] += s * falloff(seg_dist(P, a, b), r)
    for x in (-1, 1):
        B((x * .15, -.37, .08), .085, -.045)                     # eye sockets
        L((x * .06, -.4, .175), (x * .24, -.33, .17), .05, .032)  # brow ridge
        B((x * .2, -.33, -.06), .12, .04)                         # cheeks
        B((x * .06, -.44, -.1), .045, .055); B((x * .035, -.49, -.125), .022, -.025)                       # nostril wings
        L((x * .09, -.44, -.1), (x * .15, -.37, -.26), .022, -.018)   # nasolabial creases
        L((x * .1, -.39, -.24), (x * .16, -.33, -.33), .03, .012)       # jowl roll
        for k in range(3): L((x * .245, -.31, .1 + (k - 1) * .03), (x * .29, -.27, .1 + (k - 1) * .045), .008, -.004)   # crow's feet
    L((0, -.405, .1), (0, -.45, -.04), .05, .07)               # nose bridge
    B((0, -.45, -.07), .1, .2); B((0, -.5, -.05), .05, .04)                               # nose bulb
    B((0, -.47, -.13), .05, -.03)                                 # under the nose
    B((0, -.42, -.17), .07, .016); B((0, -.41, -.255), .06, .018)    # upper / lower lip
    L((-.08, -.42, -.213), (.08, -.42, -.213), .014, -.016)      # mouth line
    B((0, -.38, -.36), .1, .025)                                 # chin
    if o.get('wrinkles', True):
        for k in range(3): L((-.14, -.36, .28 + k * .045), (.14, -.36, .28 + k * .045), .009, -.005)
        L((-.025, -.41, .14), (-.035, -.41, .22), .008, -.004); L((.025, -.41, .14), (.035, -.41, .22), .008, -.004)
    P += N * disp[:, None]
    for v, p in zip(me.vertices, P): v.co = p
    setmat(h, skin_m)
    # expression shape keys (vector brushes)
    h.shape_key_add(name='Basis')
    def key(name, fn):
        k = h.shape_key_add(name=name, from_mix=False); Q = P.copy(); Q += fn(P)
        for d, q in zip(k.data, Q): d.co = q
    def vb(c, r, vec, Pp): return falloff(np.linalg.norm(Pp - np.array(c), axis=1), r)[:, None] * np.array(vec)
    key('smile', lambda Pp: vb((-.1, -.4, -.21), .06, (-.012, .01, .03), Pp) + vb((.1, -.4, -.21), .06, (.012, .01, .03), Pp) + vb((-.2, -.33, -.06), .1, (0, -.01, .02), Pp) + vb((.2, -.33, -.06), .1, (0, -.01, .02), Pp))
    key('frown', lambda Pp: vb((-.1, -.4, -.22), .06, (0, 0, -.03), Pp) + vb((.1, -.4, -.22), .06, (0, 0, -.03), Pp))
    def jaw(Pp):
        w = np.clip((-.215 - Pp[:, 2]) / .05, 0, 1) * falloff(np.abs(Pp[:, 0]), .26); w = w * (Pp[:, 1] < .1)
        return w[:, None] * np.array([0, .01, -.1])
    key('open', jaw)
    key('brow_angry', lambda Pp: vb((-.07, -.4, .17), .07, (0, -.01, -.035), Pp) + vb((.07, -.4, .17), .07, (0, -.01, -.035), Pp))
    key('brow_up', lambda Pp: vb((-.15, -.38, .19), .11, (0, 0, .035), Pp) + vb((.15, -.38, .19), .11, (0, 0, .035), Pp))
    subsurf(h, 1, 2)
    return h

class Char:
    pass
def par_bone(ob, C, b):
    bb = C.arm.data.bones[b]; ob.parent = C.arm; ob.parent_type = 'BONE'; ob.parent_bone = b
    ob.matrix_parent_inverse = (C.arm.matrix_world @ bb.matrix_local @ Matrix.Translation((0, bb.length, 0))).inverted(); return ob

def make_char(name, o, coll):
    """o: skin, hair, hair_style(side|swoop|short|curly|bald), outfit(suit|hoodie|track), suit, tie, pants, shoe, sole, cap, cap_col, eye, belly, glasses, wrinkles, jowl"""
    C = Char(); C.name = name; C.o = o
    skin = o.get('skin', '#f2c29a'); mskin = mat('skin' + skin, skin, .55, sss=.25); mhair = mat('hair' + o.get('hair', '#3a2414'), o.get('hair', '#3a2414'), .45, coat=.3)
    mwhite = mat('white', '#f7f7f4', .45); msuit = mat('suit' + o.get('suit', '#23408f'), o.get('suit', '#23408f'), .6)
    # armature
    arm_d = bpy.data.armatures.new(name + '_rig'); arm = new_obj(name, arm_d, coll); C.arm = arm
    bpy.context.view_layer.objects.active = arm; arm.select_set(True); bpy.ops.object.mode_set(mode='EDIT')
    eb = arm_d.edit_bones; belly = o.get('belly', 1.)
    def bone(n, h, t, parent=None):
        b = eb.new(n); b.head = h; b.tail = t
        if parent: b.parent = eb[parent]
        return b
    bone('root', (0, 0, 0), (0, 0, .3)); bone('hips', (0, 0, .62), (0, 0, .8), 'root'); bone('spine', (0, 0, .62), (0, 0, 1.55), 'hips')
    bone('neck', (0, 0, 1.55), (0, 0, 1.7), 'spine'); bone('head', (0, 0, 1.62), (0, 0, 2.1), 'neck')
    for s, X in (('L', 1), ('R', -1)):
        bone('arm.' + s, (X * .43 * belly, 0, 1.38), (X * .43 * belly, 0, 1.08), 'spine'); bone('fore.' + s, (X * .43 * belly, 0, 1.08), (X * .43 * belly, 0, .8), 'arm.' + s)
        bone('hand.' + s, (X * .43 * belly, 0, .8), (X * .43 * belly, 0, .68), 'fore.' + s)
        bone('thigh.' + s, (X * .17, 0, .62), (X * .17, 0, .32), 'hips'); bone('shin.' + s, (X * .17, 0, .32), (X * .17, 0, .03), 'thigh.' + s)
        bone('foot.' + s, (X * .17, 0, .03), (X * .17, -.2, .03), 'shin.' + s)
    bpy.ops.object.mode_set(mode='OBJECT')
    for pb in arm.pose.bones: pb.rotation_mode = 'XYZ'
    C.parts = []
    def attach(ob, b):
        par_bone(ob, C, b); C.parts.append(ob); return ob
    def sph(n, loc, sc, m, b, rings=24):
        s = uv_sphere(name + n, coll, 40, rings); s.location = loc; s.scale = sc; setmat(s, m); attach(s, b); return s
    # ---- legs + shoes
    mp = mat('pants' + o.get('pants', '#1f3f8f'), o.get('pants', '#1f3f8f'), .65); msh = mat('shoe' + o.get('shoe', '#121212'), o.get('shoe', '#121212'), .25, coat=.8)
    for s, X in (('L', 1), ('R', -1)):
        sph('thigh' + s, (X * .17, 0, .47), (.15, .15, .22), mp, 'thigh.' + s); sph('shin' + s, (X * .17, 0, .18), (.14, .14, .2), mp, 'shin.' + s)
        sh = rbox(name + 'shoe' + s, coll, (.25, .4, .15), .45); sh.location = (X * .17, -.07, .045); setmat(sh, msh); subsurf(sh, 2); attach(sh, 'foot.' + s)
        if o.get('sole'): so = rbox(name + 'sole' + s, coll, (.26, .41, .045), .4); so.location = (X * .17, -.07, -.015); setmat(so, mat('sole' + o['sole'], o['sole'], .5)); subsurf(so, 1); attach(so, 'foot.' + s)
    # ---- torso (pear) ----
    tor = uv_sphere(name + 'torso', coll, 64, 40); me = tor.data
    for v in me.vertices:
        z = v.co.z; k = 1 + .14 * max(0, -z) - .1 * max(0, z) ** 2; v.co = Vector((v.co.x * .44 * belly * k, v.co.y * .38 * belly * k, z * .56))
    tor.location = (0, 0, 1.04); setmat(tor, msuit); subsurf(tor, 1); attach(tor, 'spine'); C.torso = tor
    def wrap(n, shape_pts, m, thick=.01, off=.004, z0=1.04):
        me = bpy.data.meshes.new(n); bm = bmesh.new(); q = [Vector((x, -.6, z)) for x, z in shape_pts]; tip = None
        if len(q) == 5: tip = q[3]; q = [q[0], q[1], q[2], q[4]]
        NU, NV = 10, 14; G = []
        for j in range(NV + 1):
            v = j / NV; row = []
            for i in range(NU + 1):
                u = i / NU; p = (q[0] * (1 - u) + q[1] * u) * (1 - v) + (q[3] * (1 - u) + q[2] * u) * v
                if tip is not None and j == NV: p = p + Vector((0, 0, (tip.z - q[2].z) * (1 - abs(2 * u - 1))))
                row.append(bm.verts.new(p))
            G.append(row)
        for j in range(NV):
            for i in range(NU): bm.faces.new((G[j][i], G[j][i + 1], G[j + 1][i + 1], G[j + 1][i]))
        bm.to_mesh(me); bm.free()
        ob = new_obj(name + n, me, coll); setmat(ob, m)
        sw = ob.modifiers.new('wrap', 'SHRINKWRAP'); sw.target = tor; sw.wrap_method = 'PROJECT'; sw.use_project_y = True; sw.use_negative_direction = True; sw.use_positive_direction = True; sw.offset = off
        so = ob.modifiers.new('solid', 'SOLIDIFY'); so.thickness = thick; so.offset = 1; sub = subsurf(ob, 1); attach(ob, 'spine')
        for p in ob.data.polygons: p.use_smooth = True
        return ob
    outfit = o.get('outfit', 'suit')
    if outfit == 'suit':
        wrap('shirt', [(-.15, 1.56), (.15, 1.56), (.02, 1.08), (-.02, 1.08)], mwhite, .006, .003)
        mt = mat('tie' + o.get('tie', '#d8262c'), o.get('tie', '#d8262c'), .4)
        wrap('tie', [(-.035, 1.5), (.035, 1.5), (.06, 1.02), (0, .95), (-.06, 1.02)], mt, .012, .012)
        k = sph('knot', (0, -.34 * belly - .0, 1.51), (.05, .035, .045), mt, 'spine')
        ml = mat('lapel' + o.get('suit', ''), shade(o.get('suit', '#23408f'), -.25), .55)
        for X in (-1, 1): wrap('lapel%d' % X, [(X * .15, 1.56), (X * .21, 1.5), (X * .05, 1.1), (X * .02, 1.1)], ml, .008, .009)
        for z in (1.0, .88): sph('btn%.2f' % z, (0, -.42 * belly * 1.05, z), (.022, .012, .022), mat('btn', '#111111', .3), 'spine')
        if o.get('pin'): sph('pin', (.2, -.34 * belly, 1.4), (.025, .01, .018), mat('pin' + o['pin'], o['pin'], .3, .5), 'spine')
        col = cyl(name + 'collar', coll, .16, .1, 32); col.location = (0, 0, 1.58); setmat(col, mwhite); subsurf(col, 1); attach(col, 'spine')
    elif outfit == 'hoodie':
        hc = shade(o.get('suit', '#f07f2a'), -.12); mh = mat('hood' + hc, hc, .75)
        hood = torus(name + 'hood', coll, .19, .075); hood.location = (0, .05, 1.57); hood.rotation_euler = (math.radians(-75), 0, 0); setmat(hood, mh); attach(hood, 'spine')
        wrap('pocket', [(-.22, .92), (.22, .92), (.17, 1.12), (-.17, 1.12)], mh, .01, .005)
        for X in (-1, 1): curve_tube(name + 'string%d' % X, coll, [(X * .06, -.32, 1.52), (X * .07, -.36, 1.4), (X * .075, -.37, 1.3)], .011, mwhite); attach(bpy.data.objects[name + 'string%d' % X], 'spine')
        col = cyl(name + 'collar', coll, .15, .08, 32); col.location = (0, 0, 1.58); setmat(col, mh); subsurf(col, 1); attach(col, 'spine')
    else:
        for X in (-1, 1): wrap('stripe%d' % X, [(X * .08, 1.58), (X * .13, 1.58), (X * .2, .6), (X * .15, .6)], mwhite, .006, .004)
        if o.get('bib'): wrap('bib', [(-.15, 1.15), (.15, 1.15), (.15, 1.33), (-.15, 1.33)], mwhite, .006, .01)
        col = cyl(name + 'collar', coll, .15, .07, 32); col.location = (0, 0, 1.58); setmat(col, mat('trim' + o['suit'], shade(o['suit'], -.2), .6)); subsurf(col, 1); attach(col, 'spine')
    # ---- arms, cuffs, mitten hands ----
    sleeve = msuit; cuffm = mwhite if outfit == 'suit' else mat('cuff' + o.get('suit', ''), shade(o.get('suit', '#f07f2a'), -.2), .7)
    for s, X in (('L', 1), ('R', -1)):
        sph('shoulder' + s, (X * .43 * belly, 0, 1.38), (.16, .16, .16), sleeve, 'arm.' + s)
        sph('upper' + s, (X * .43 * belly, 0, 1.22), (.125, .125, .2), sleeve, 'arm.' + s); sph('fore' + s, (X * .43 * belly, 0, .94), (.115, .115, .19), sleeve, 'fore.' + s)
        cf = cyl(name + 'cuff' + s, coll, .1, .07, 28); cf.location = (X * .43 * belly, 0, .79); setmat(cf, cuffm); subsurf(cf, 1); attach(cf, 'fore.' + s)
        hd = rbox(name + 'hand' + s, coll, (.13, .17, .2), .45); hd.location = (X * .43 * belly, -.01, .67); setmat(hd, mskin); subsurf(hd, 2); attach(hd, 'hand.' + s)
        th = uv_sphere(name + 'thumb' + s, coll, 24, 16); th.location = (X * (.43 * belly - .02), -.09, .71); th.scale = (.04, .04, .07); th.rotation_euler = (0.3, 0, -X * .5); setmat(th, mskin); attach(th, 'hand.' + s)
        C.__dict__['hand' + s] = hd
    # ---- head ----
    nk = cyl(name + 'neck', coll, .13, .16, 28); nk.location = (0, 0, 1.62); setmat(nk, mskin); attach(nk, 'neck')
    HZ = 2.08
    head = sculpt_head(coll, mskin, o); head.location = (0, 0, HZ); attach(head, 'head'); C.head = head
    # ears
    for X in (-1, 1):
        e = uv_sphere(name + 'ear%d' % X, coll, 32, 20); e.location = (X * .43, .0, HZ - .02); e.scale = (.06, .1, .13); setmat(e, mskin); attach(e, 'head')
        ei = uv_sphere(name + 'eari%d' % X, coll, 24, 16); ei.location = (X * .47, -.01, HZ - .02); ei.scale = (.02, .06, .08); setmat(ei, mat('skinD' + skin, shade(skin, -.3), .6)); attach(ei, 'head')
    # eyes + lids
    C.eyes, C.lids, C.lidsLo, C.brows = [], [], [], []
    me_ = eye_mat(o.get('eye', '#4f86c6'))
    for X in (-1, 1):
        ey = uv_sphere(name + 'eye%d' % X, coll, 40, 28); ey.location = (X * .15, -.33, HZ + .075); ey.scale = (.07, .07, .07); setmat(ey, me_); attach(ey, 'head'); C.eyes.append(ey)
        for lo in (False, True):
            lid = uv_sphere(name + ('lidlo' if lo else 'lid') + str(X), coll, 40, 28)
            bm = bmesh.new(); bm.from_mesh(lid.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if (v.co.z < -.02 if not lo else v.co.z > .02)], context='VERTS'); bm.to_mesh(lid.data); bm.free()
            so = lid.modifiers.new('s', 'SOLIDIFY'); so.thickness = .15; subsurf(lid, 1)
            lid.location = (X * .15, -.33, HZ + .075); lid.scale = (.078, .078, .078); lid.rotation_mode = 'XYZ'; setmat(lid, mskin); attach(lid, 'head')
            (C.lidsLo if lo else C.lids).append(lid)
        mb = mat('brow' + o.get('brow', o.get('hair', '#3a2414')), o.get('brow', o.get('hair', '#3a2414')), .6)
        br = curve_tube(name + 'brow%d' % X, coll, [(X * -.09, -.005, -.01), (0, -.01, .015), (X * .1, .05, -.01)], .026, mb, taper=[.8, 1.1, .6]); br.location = (X * .15, -.4, HZ + .2); attach(br, 'head'); C.brows.append(br); br['z0'] = br.location.z
    # mouth: boolean cutter + inside (dark cavity, teeth, tongue)
    cut = uv_sphere(name + 'mouthcut', coll, 32, 16); cut.location = (0, -.43, HZ - .225); cut.scale = (.085, .08, .02); cut.display_type = 'WIRE'; cut.hide_render = True; attach(cut, 'head'); C.cut = cut
    setmat(cut, mat('mouthin', '#4a0e10', .7))
    bo = head.modifiers.new('mouth', 'BOOLEAN'); bo.object = cut; bo.operation = 'DIFFERENCE'; bo.solver = 'EXACT'; bo.material_mode = 'TRANSFER'
    inside = uv_sphere(name + 'mouthin', coll, 32, 16); inside.location = (0, -.33, HZ - .24); inside.scale = (.1, .08, .09); setmat(inside, mat('mouthin', '#4a0e10', .7)); attach(inside, 'head')
    teeth = rbox(name + 'teeth', coll, (.12, .05, .03), .4); teeth.location = (0, -.365, HZ - .205); setmat(teeth, mat('teeth', '#fbfbf6', .2, coat=.5)); subsurf(teeth, 1); attach(teeth, 'head'); C.teeth = teeth
    tongue = uv_sphere(name + 'tongue', coll, 24, 16); tongue.location = (0, -.37, HZ - .29); tongue.scale = (.06, .06, .025); setmat(tongue, mat('tongue', '#d0544e', .45)); attach(tongue, 'head'); C.tongue = tongue
    if o.get('glasses'):
        mg = mat('frames', '#1a1a1a', .25, .3)
        for X in (-1, 1): g = torus(name + 'gl%d' % X, coll, .085, .011); g.location = (X * .15, -.41, HZ + .075); g.rotation_euler = (math.pi / 2, 0, 0); setmat(g, mg); attach(g, 'head')
        b_ = curve_tube(name + 'glb', coll, [(-.065, -.42, HZ + .08), (0, -.435, HZ + .09), (.065, -.42, HZ + .08)], .01, mg); attach(b_, 'head')
    make_hair(C, coll, mhair, o, HZ)
    if o.get('cap'): make_cap(C, coll, o, HZ)
    return C

def make_hair(C, coll, m, o, HZ):
    st = o.get('hair_style', 'side'); name = C.name
    def onhead(th, ph, lift):  # th from top, ph around (0 = front -Y)
        return (math.sin(th) * math.sin(ph) * .43 * lift, -math.sin(th) * math.cos(ph) * .415 * lift, HZ + math.cos(th) * .48 * lift)
    m2 = mat('hair2' + o.get('hair', ''), shade(o.get('hair', '#3a2414'), -.15), .5, coat=.3)
    if st in ('side', 'swoop'):
        cap = uv_sphere(name + 'hairbase', coll, 48, 24); bm = bmesh.new(); bm.from_mesh(cap.data)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if (v.co.y < -.1 and v.co.z < .5) or v.co.z < -.1], context='VERTS'); bm.to_mesh(cap.data); bm.free()
        cap.location = (0, .0, HZ + .005); cap.scale = (.432, .42, .485); setmat(cap, m); subsurf(cap, 1); C.parts.append(cap); par_bone(cap, C, 'head')
        N = 30 if st == 'swoop' else 26
        for i in range(N):
            u = i / (N - 1); phi = -1.3 + 2.6 * u; pts = []; front = (1.2 + .06 * math.sin(u * math.pi)) if st == 'swoop' else 1.12
            a0 = .55 + .35 * abs(u - .5)
            for k in range(9):
                v = k / 8; a = a0 + (math.pi + .45 - a0) * v; lift = front + (1.03 - front) * min(1, v * 1.6)
                sw = (.25 * (1 - v)) if st == 'swoop' else (-.12 * (1 - v)); ph_ = phi + sw
                pts.append((math.sin(ph_) * math.sin(a) * .43 * lift, -math.cos(a) * .415 * lift, HZ + math.cos(ph_) * math.sin(a) * .48 * lift))
            ob = curve_tube(name + 'strand%d' % i, coll, pts, .036, m if i % 2 else m2, taper=[.5, 1, 1.1, 1.1, 1, 1, .9, .8, .6])
            par_bone(ob, C, 'head')
        for X in (-1, 1):
            for j in range(5):
                pts = [onhead(1.05 + j * .12, X * (1.45 + .04 * j), 1.04), onhead(1.25 + j * .12, X * 1.75, 1.04), onhead(1.5 + j * .1, X * 2.0, 1.03)]
                ob = curve_tube(name + 'side%d%d' % (X, j), coll, pts, .03, m if j % 2 else m2); par_bone(ob, C, 'head')
    elif st == 'short':
        cap = uv_sphere(name + 'hairbase', coll, 48, 24); bm = bmesh.new(); bm.from_mesh(cap.data)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.y < -.25 or v.co.z < -.35], context='VERTS'); bm.to_mesh(cap.data); bm.free()
        so = cap.modifiers.new('s', 'SOLIDIFY'); so.thickness = .04; cap.location = (0, .01, HZ + .01); cap.scale = (.44, .425, .49); setmat(cap, m); subsurf(cap, 1)
        par_bone(cap, C, 'head')
    elif st == 'curly':
        bb = C.arm.data.bones['head']
        base = uv_sphere(name + 'hairbase', coll, 48, 24); bm = bmesh.new(); bm.from_mesh(base.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < .25 and v.co.y < -.3 or v.co.z < -.2], context='VERTS'); bm.to_mesh(base.data); bm.free()
        base.location = (0, 0, HZ); base.scale = (.435, .42, .49); setmat(base, m); par_bone(base, C, 'head')
        for ring in range(6):
            th = .1 + ring * .26; n = 4 + ring * 5
            for i in range(n):
                ph = i / n * 2 * math.pi + ring * .3
                if ring >= 3 and math.cos(ph) > .5: continue
                b = uv_sphere(name + 'curl%d_%d' % (ring, i), coll, 20, 12); b.location = onhead(th, ph, 1.04); b.scale = (.085, .085, .085); setmat(b, m if (i + ring) % 3 else m2)
                par_bone(b, C, 'head')

def make_cap(C, coll, o, HZ):
    name = C.name; bb = C.arm.data.bones['head']; mc = mat('cap' + o['cap_col'], o['cap_col'], .55)
    def par(ob):
        par_bone(ob, C, 'head'); return ob
    dome = uv_sphere(name + 'capdome', coll, 48, 24); bm = bmesh.new(); bm.from_mesh(dome.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < .42], context='VERTS'); bm.to_mesh(dome.data); bm.free()
    so = dome.modifiers.new('s', 'SOLIDIFY'); so.thickness = .05; subsurf(dome, 1); dome.location = (0, 0, HZ); dome.scale = (.46, .45, .5); setmat(dome, mc); par(dome)
    brim = uv_sphere(name + 'brim', coll, 48, 16); brim.location = (0, -.36, HZ + .2); brim.scale = (.36, .3, .022); brim.rotation_euler = (math.radians(-10), 0, 0); setmat(brim, mat('brim' + o['cap_col'], shade(o['cap_col'], -.2), .5)); par(brim)
    btn = uv_sphere(name + 'capbtn', coll, 16, 10); btn.location = (0, 0, HZ + .48); btn.scale = (.04, .04, .025); setmat(btn, mc); par(btn)
    if o.get('cap_logo'):
        lg = cyl(name + 'logo', coll, .08, .01, 32); lg.location = (0, -.36, HZ + .37); lg.rotation_euler = (math.radians(65), 0, 0); setmat(lg, mat('logo' + o['cap_logo'], o['cap_logo'], .4)); par(lg)

# ---------------- posing ----------------
POSES = {
    'stand': {'arm.L': (0, 0, -.12), 'arm.R': (0, 0, .12), 'fore.L': (.15, 0, 0), 'fore.R': (.15, 0, 0)},
    'shrug': {'arm.L': (0, 0, -1.0), 'arm.R': (0, 0, 1.0), 'fore.L': (1.3, 0, 0), 'fore.R': (1.3, 0, 0)},
    'cheer': {'arm.L': (.3, 0, -2.6), 'arm.R': (.3, 0, 2.6), 'fore.L': (.2, 0, 0), 'fore.R': (.2, 0, 0)},
    'cross': {'arm.L': (1.0, 0, -.2), 'arm.R': (1.0, 0, .2), 'fore.L': (1.7, 0, -.9), 'fore.R': (1.7, 0, .9)},
    'argue': {'arm.R': (1.3, 0, .2), 'fore.R': (.9, 0, 0), 'arm.L': (.6, 0, -.4), 'fore.L': (1.2, 0, 0)},
    'fly': {'arm.L': (2.9, 0, -.3), 'arm.R': (2.9, 0, .3), 'thigh.L': (-.2, 0, 0), 'thigh.R': (-.45, 0, 0), 'shin.L': (-.5, 0, 0), 'shin.R': (-.9, 0, 0)},
    'sit': {'thigh.L': (1.5, 0, 0), 'thigh.R': (1.5, 0, 0), 'shin.L': (-1.5, 0, 0), 'shin.R': (-1.5, 0, 0), 'arm.L': (.9, 0, -.1), 'arm.R': (.9, 0, .1), 'fore.L': (.5, 0, 0), 'fore.R': (.5, 0, 0)},
}
def set_pose(C, name, ph=0., lean=None, jump=False):
    pb = C.arm.pose.bones
    for b in pb: b.rotation_euler = (0, 0, 0); b.location = (0, 0, 0)
    s, c = math.sin(ph), math.cos(ph)
    if name in ('run', 'jog', 'walk'):
        A = {'walk': .45, 'jog': .75, 'run': 1.05}[name]
        # Blender bone X rotation: + swings the limb forward (-Y) for these bones (they point down)
        pb['thigh.L'].rotation_euler = (s * A, 0, 0); pb['thigh.R'].rotation_euler = (-s * A, 0, 0)
        pb['shin.L'].rotation_euler = (-(max(0, math.sin(ph + 1.4)) * A * 1.5 + .1), 0, 0); pb['shin.R'].rotation_euler = (-(max(0, math.sin(ph + 1.4 + math.pi)) * A * 1.5 + .1), 0, 0)
        pb['arm.L'].rotation_euler = (-s * A * .9, 0, -.12); pb['arm.R'].rotation_euler = (s * A * .9, 0, .12)
        pb['fore.L'].rotation_euler = ((.4 if name == 'walk' else 1.5), 0, 0); pb['fore.R'].rotation_euler = ((.4 if name == 'walk' else 1.5), 0, 0)
        pb['hips'].location = (0, abs(c) * (.03 if name == 'walk' else .09) - (0 if name == 'walk' else .04), 0)
        L = lean if lean is not None else {'walk': .04, 'jog': .14, 'run': .28}[name]
        pb['spine'].rotation_euler = (L, s * .12, 0); pb['head'].rotation_euler = (-L * .6, 0, 0)
    else:
        for k, v in POSES.get(name, POSES['stand']).items(): pb[k].rotation_euler = v
        pb['spine'].rotation_euler = (0, 0, math.sin(ph * .5) * .02)
        if name == 'argue': pb['arm.R'].rotation_euler = (1.3 + math.sin(ph * 1.7) * .35, 0, .2); pb['fore.R'].rotation_euler = (.9 + math.cos(ph * 1.3) * .3, 0, 0)
        if name == 'cheer': pb['arm.R'].rotation_euler = (.3, 0, 2.6 + math.sin(ph * 2) * .15); pb['hips'].location = (0, abs(math.sin(ph)) * (.25 if jump else 0), 0)
        if lean is not None: pb['spine'].rotation_euler = (lean, 0, 0)
    for b in pb:
        if b.name.split('.')[0] in ('arm', 'fore', 'thigh', 'shin'): e = b.rotation_euler; b.rotation_euler = (-e.x, e.y, e.z)

EXPR = {  # smile, frown, brow_angry, brow_up, open, upper lid, lower lid
    'neutral': (0, 0, 0, 0, 0, -.9, 1.15), 'happy': (1, 0, 0, .4, .25, -.75, .55), 'shout': (0, 0, .7, 0, 1, -1.1, 1.2), 'angry': (0, .5, 1, 0, .15, -.5, 1.1),
    'sad': (0, 1, 0, .2, 0, -.65, 1.15), 'surprised': (0, 0, 0, 1, .8, -1.35, 1.3), 'smug': (.6, 0, .3, 0, 0, -.35, .8)}
def set_face(C, expr='neutral', talk=None, blink=False, look=(0, 0)):
    sm, fr, ba, bu, op, lid, lidlo = EXPR.get(expr, EXPR['neutral'])
    if talk is not None: op = max(op * .5, .2 + .8 * talk)
    kb = C.head.data.shape_keys.key_blocks
    kb['smile'].value = sm; kb['frown'].value = fr; kb['brow_angry'].value = ba; kb['brow_up'].value = bu; kb['open'].value = op
    C.cut.scale = (.085 + .015 * sm, .08, .006 + .07 * op); C.cut.location.z = C.head.location.z - .222 - .035 * op
    C.cut.hide_viewport = False
    C.head.modifiers['mouth'].show_render = op > .04; C.head.modifiers['mouth'].show_viewport = op > .04
    C.teeth.location.z = C.head.location.z - .205 - .01 * op; C.tongue.location.z = C.head.location.z - .27 - .04 * op
    for i, l in enumerate(C.lids):
        X = -1 if i == 0 else 1
        l.rotation_euler = ((.3 if blink else lid), 0, (.25 * X if expr in ('angry', 'shout') else -.2 * X if expr == 'sad' else 0))
    for l in C.lidsLo: l.rotation_euler = ((.0 if blink else lidlo), 0, 0)
    for e in C.eyes: e.rotation_euler = (look[1] * .35, 0, -look[0] * .5)
    for i, b in enumerate(C.brows):
        X = -1 if i == 0 else 1; b.location.z = b['z0'] + ({'surprised': .05, 'happy': .02, 'angry': -.03, 'shout': -.02}.get(expr, 0)); b.rotation_euler = (0, X * {'angry': -.35, 'shout': -.3, 'sad': .3, 'smug': -.1}.get(expr, 0), 0)
