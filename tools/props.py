# Blender-Skript: alle Stations-Objekte der Honigroute.
# Aufruf: ~/Applications/Blender.app/Contents/MacOS/Blender -b -P tools/props.py
# Blender: Z oben, Vorderseite = -Y. Materialien tragen nur Namen; die Oberflächen kommen aus three.js.
import bpy, bmesh, math, os
from mathutils import Matrix, Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'models')
MATS = {}
def mat(name):
    if name not in MATS: MATS[name] = bpy.data.materials.new(name)
    return MATS[name]
made = []

def finish(name, bm, material, loc=(0, 0, 0), bevel=0.0, seg=4, subsurf=0, solid=0.0, smooth=True, rot=None):
    me = bpy.data.meshes.new(name)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    if solid:
        s = ob.modifiers.new('solid', 'SOLIDIFY'); s.thickness = solid; s.offset = 0
    if bevel:
        b = ob.modifiers.new('bevel', 'BEVEL'); b.width = bevel; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(40)
    if subsurf: ob.modifiers.new('sub', 'SUBSURF').levels = subsurf
    if smooth:
        for p in me.polygons: p.use_smooth = True
        if bevel and not subsurf:
            w = ob.modifiers.new('wn', 'WEIGHTED_NORMAL'); w.keep_sharp = True
    me.materials.append(mat(material))
    ob.location = loc
    if rot: ob.rotation_euler = rot
    made.append(ob); return ob

def lathe(name, profile, material, steps=64, subsurf=2, loc=(0, 0, 0), solid=0.0, rot=None):
    bm = bmesh.new()
    vs = [bm.verts.new((x, 0, z)) for x, z in profile]
    for a, b in zip(vs, vs[1:]): bm.edges.new((a, b))
    bmesh.ops.spin(bm, geom=bm.verts[:] + bm.edges[:], cent=(0, 0, 0), axis=(0, 0, 1), angle=math.tau, steps=steps, use_duplicate=False)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    return finish(name, bm, material, loc, subsurf=subsurf, solid=solid, rot=rot)

def box(name, size, material, loc=(0, 0, 0), bevel=0.08, seg=5, rot=None):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    return finish(name, bm, material, loc, bevel=min(bevel, min(size) * 0.49), seg=seg, rot=rot)

def cyl(name, r, depth, material, loc=(0, 0, 0), bevel=0.05, segs=48, rot=None, r2=None):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=r, radius2=r if r2 is None else r2, depth=depth)
    return finish(name, bm, material, loc, bevel=bevel, seg=3, rot=rot)

def plate(name, pts, thick, material, loc=(0, 0, 0), bevel=0.06, seg=4, subsurf=0, rot=None):
    """flache Form in der XZ-Ebene (zeigt nach vorn), Dicke entlang Y"""
    bm = bmesh.new(); bm.faces.new([bm.verts.new((x, 0, z)) for x, z in pts])
    return finish(name, bm, material, loc, bevel=bevel, seg=seg, subsurf=subsurf, solid=thick, rot=rot)

def torus(name, R, r, material, loc=(0, 0, 0), rot=None, segs=64):
    bm = bmesh.new()
    circ = bmesh.ops.create_circle(bm, segments=16, radius=r)['verts']
    bmesh.ops.rotate(bm, verts=circ, matrix=Matrix.Rotation(math.pi / 2, 3, 'X'))
    bmesh.ops.translate(bm, verts=circ, vec=(R, 0, 0))
    bmesh.ops.spin(bm, geom=bm.verts[:] + bm.edges[:], cent=(0, 0, 0), axis=(0, 0, 1), angle=math.tau, steps=segs, use_duplicate=False)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    return finish(name, bm, material, loc, rot=rot)

def sphere(name, r, material, loc=(0, 0, 0), scale=(1, 1, 1)):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=20, radius=r)
    bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    return finish(name, bm, material, loc)

def rrect(w, h, r, n=8):
    pts = []
    for cx, cz, a0 in [(w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)]:
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n); pts.append((cx + math.cos(a) * r, cz + math.sin(a) * r))
    return pts

import sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bake
def export(fname, **kw):
    bake.process(made, **kw)
    bake.export_glb(os.path.join(OUT, fname + '.glb'), made)
    for o in made: bpy.data.objects.remove(o, do_unlink=True)
    made.clear(); print('EXPORTED', fname, flush=True)

HEX = [(math.cos(math.radians(60 * i)), math.sin(math.radians(60 * i))) for i in range(6)]
def hexprism(name, r, h, material, loc=(0, 0, 0), bevel=0.07):
    bm = bmesh.new()
    lo = [bm.verts.new((x * r, y * r, 0)) for x, y in HEX]; hi = [bm.verts.new((x * r, y * r, h)) for x, y in HEX]
    bm.faces.new(lo[::-1]); bm.faces.new(hi)
    for i in range(6): bm.faces.new([lo[i], lo[(i + 1) % 6], hi[(i + 1) % 6], hi[i]])
    return finish(name, bm, material, loc, bevel=bevel, seg=4)

# ============ 1. Leuchtturm (SEO & GEO) ============
def rock(name, r, loc, seed, squash=0.7):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4, radius=r)
    ob = finish(name, bm, 'rock', loc)
    tex = bpy.data.textures.new(name + 'T', 'VORONOI'); tex.noise_scale = r * 0.9; tex.distance_metric = 'DISTANCE_SQUARED'
    d = ob.modifiers.new('disp', 'DISPLACE'); d.texture = tex; d.strength = r * 0.55; d.texture_coords = 'GLOBAL'
    tex2 = bpy.data.textures.new(name + 'T2', 'CLOUDS'); tex2.noise_scale = r * 0.35
    d2 = ob.modifiers.new('disp2', 'DISPLACE'); d2.texture = tex2; d2.strength = r * 0.18; d2.texture_coords = 'GLOBAL'
    dec = ob.modifiers.new('dec', 'DECIMATE'); dec.ratio = 0.22
    ob.scale = (1, 1 + 0.2 * math.sin(seed), squash); ob.rotation_euler = (0.2 * math.sin(seed * 3), 0.2 * math.cos(seed * 5), seed)
    for p in ob.data.polygons: p.use_smooth = False
    return ob
for i, (x, y, r) in enumerate([(2.6, -1.2, 1.5), (-2.7, -0.6, 1.7), (0.4, 2.8, 1.6), (-1.2, -2.9, 1.2), (3.1, 1.6, 1.1), (-3.0, 2.2, 1.0), (1.6, -3.1, 0.9), (4.2, -0.2, 0.7), (-4.3, 0.6, 0.6)]):
    rock(f'rock{i}', r, (x, y, r * 0.18), i * 1.7 + 0.4)
lathe('plinth', [(0, 0), (2.7, 0), (2.75, 0.5), (2.55, 0.95), (2.2, 1.1), (0, 1.1)], 'stone', subsurf=1, steps=10)
# schlanker, leicht geschwungener Turm
Z0, HT = 1.1, 11.4
def rad(t): return 1.95 - 1.0 * t + 0.42 * (1 - t) ** 4
N = 24
lathe('tower', [(rad(i / N), Z0 + HT * i / N) for i in range(N + 1)], 'white', subsurf=1)
for i, (t0, t1) in enumerate([(0.2, 0.36), (0.58, 0.74)]):
    lathe(f'band{i}', [(rad(t0 + (t1 - t0) * k / 6) + 0.035, Z0 + HT * (t0 + (t1 - t0) * k / 6)) for k in range(7)], 'hot', subsurf=1)
for i, t in enumerate([0.2, 0.36, 0.58, 0.74]):
    torus(f'neon{i}', rad(t) + 0.06, 0.045, 'glowPink', loc=(0, 0, Z0 + HT * t))
top = Z0 + HT
# Galerie mit Konsolen und Geländer
lathe('corbel', [(rad(1), top - 0.5), (1.5, top - 0.12), (1.95, top), (1.95, top + 0.14), (0, top + 0.14)], 'dark', subsurf=1)
torus('rail', 1.86, 0.04, 'gold', loc=(0, 0, top + 0.95))
torus('rail2', 1.86, 0.025, 'gold', loc=(0, 0, top + 0.55))
for i in range(16):
    a = math.tau * i / 16
    cyl(f'post{i}', 0.03, 0.85, 'gold', loc=(math.cos(a) * 1.86, math.sin(a) * 1.86, top + 0.55), bevel=0, segs=8)
# Laterne
lathe('lanternBase', [(1.12, top + 0.14), (1.12, top + 0.5), (1.05, top + 0.55)], 'dark', subsurf=0, solid=0.08)
lathe('lantern', [(1.05, top + 0.55), (1.05, top + 2.35)], 'glass', subsurf=0, solid=0.04)
for i in range(10):
    a = math.tau * i / 10
    cyl(f'mullion{i}', 0.035, 1.8, 'dark', loc=(math.cos(a) * 1.05, math.sin(a) * 1.05, top + 1.45), bevel=0, segs=8)
prof = [(0, top + 0.6)]
for k in range(7):
    z = top + 0.7 + k * 0.22; r = 0.62 - abs(k - 3) * 0.1
    prof += [(r * 0.75, z), (r, z + 0.07), (r, z + 0.13), (r * 0.75, z + 0.2)]
prof.append((0, top + 2.3))
lathe('lamp', prof, 'glow', subsurf=1, steps=40)
lathe('roofRim', [(1.3, top + 2.35), (1.38, top + 2.42), (1.3, top + 2.52)], 'dark', subsurf=1, solid=0.06)
lathe('roof', [(1.28, top + 2.5), (1.15, top + 2.95), (0.8, top + 3.4), (0.35, top + 3.7), (0.12, top + 3.8), (0.1, top + 4.0), (0, top + 4.02)], 'hot')
sphere('finial', 0.17, 'gold', loc=(0, 0, top + 4.12))
cyl('rod', 0.025, 0.9, 'gold', loc=(0, 0, top + 4.6), bevel=0, segs=8)
# Tür mit Bogen und Stufen, Fenster mit Rahmen
plate('doorFrame', rrect(1.25, 2.1, 0.6), 0.3, 'stone', loc=(0, -(rad(0.06) - 0.05), Z0 + 1.05), bevel=0.05)
plate('door', rrect(0.95, 1.85, 0.47), 0.36, 'hot', loc=(0, -(rad(0.06) - 0.02), Z0 + 0.95), bevel=0.04)
sphere('knob', 0.06, 'gold', loc=(0.28, -(rad(0.06) + 0.2), Z0 + 0.9))
for i in range(3): box(f'step{i}', (1.9 - i * 0.3, 0.5, 0.2), 'stone', loc=(0, -(2.9 - i * 0.3), 0.75 + i * 0.2), bevel=0.05)
for i, t in enumerate([0.47, 0.86]):
    z = Z0 + HT * t
    plate(f'winFrame{i}', rrect(0.72, 1.0, 0.34), 0.26, 'stone', loc=(0, -(rad(t) - 0.06), z), bevel=0.04)
    plate(f'window{i}', rrect(0.5, 0.78, 0.24), 0.3, 'glow', loc=(0, -(rad(t) - 0.05), z), bevel=0.03)
export('lighthouse')

# ============ 2. Smartphone (Content Creation) ============
plate('phoneBody', rrect(4.2, 8.2, 0.62), 0.42, 'dark', bevel=0.09, seg=5)
plate('phoneFrame', rrect(4.28, 8.28, 0.66), 0.3, 'chrome', bevel=0.06, seg=4)
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, -0.225, 0), rotation=(math.pi / 2, 0, 0))
scr = bpy.context.object; scr.name = 'screen'; scr.scale = (3.82, 7.82, 1); scr.data.materials.append(mat('screen')); made.append(scr)
plate('island', rrect(1.2, 0.34, 0.17), 0.03, 'dark', loc=(0, -0.24, 3.45), bevel=0.01, seg=2)
plate('camBump', rrect(1.7, 1.7, 0.5), 0.14, 'chrome', loc=(-0.95, 0.26, 2.75), bevel=0.05, seg=4)
for i, (x, z) in enumerate([(-1.35, 3.1), (-0.55, 3.1), (-0.95, 2.4)]):
    cyl(f'cam{i}', 0.3, 0.1, 'dark', loc=(x, 0.36, z), rot=(math.pi / 2, 0, 0), bevel=0.03)
box('btn0', (0.08, 0.16, 0.9), 'chrome', loc=(2.16, 0, 1.6), bevel=0.03)
box('btn1', (0.08, 0.16, 0.55), 'chrome', loc=(-2.16, 0, 2.2), bevel=0.03)
export('phone', ground=False)

# ============ 3. Browserfenster (Web & App) ============
plate('win', rrect(9.6, 6.4, 0.45), 0.24, 'dark', bevel=0.07, seg=5)
plate('winGlass', rrect(9.2, 5.1, 0.3), 0.02, 'plum', loc=(0, -0.13, -0.45), bevel=0)
plate('bar', rrect(9.2, 0.62, 0.3), 0.03, 'plum', loc=(0, -0.13, 2.7), bevel=0)
plate('url', rrect(5.4, 0.34, 0.17), 0.03, 'dark', loc=(0.6, -0.15, 2.7), bevel=0)
for i, m in enumerate(['dotR', 'dotY', 'dotG']): sphere(f'dot{i}', 0.13, m, loc=(-4.2 + i * 0.42, -0.16, 2.7), scale=(1, 0.5, 1))
plate('layer0', rrect(8.6, 1.9, 0.3), 0.16, 'hot', loc=(0, -0.2, 1.1), bevel=0.05)
plate('layer1', rrect(2.6, 2.4, 0.3), 0.16, 'white', loc=(-3, -0.2, -1.55), bevel=0.05)
plate('layer2', rrect(2.6, 2.4, 0.3), 0.16, 'pink', loc=(0, -0.2, -1.55), bevel=0.05)
plate('layer3', rrect(2.6, 2.4, 0.3), 0.16, 'white', loc=(3, -0.2, -1.55), bevel=0.05)
plate('layer4', rrect(2.3, 0.62, 0.31), 0.2, 'glow', loc=(-2.6, -0.2, 0.7), bevel=0.05)
plate('cursor', [(0, 0), (0, -1.5), (0.4, -1.12), (0.72, -1.82), (1.0, -1.69), (0.69, -1.0), (1.2, -1.0)], 0.2, 'white', bevel=0.05, seg=3)
export('browser', ground=False)

# ============ 4. Zahnräder + Förderband (Vertrieb & Automation) ============
def gear(name, R, teeth, depth, material, loc):
    bm = bmesh.new(); outer = []; inner = []; n = teeth * 8; root = R * 0.8; hole = R * 0.52
    for i in range(n):
        a = math.tau * i / n; k = i % 8
        rr = R if k in (1, 2, 3) else (root if k in (5, 6, 7) else (R + root) / 2)
        outer.append(bm.verts.new((math.cos(a) * rr, 0, math.sin(a) * rr))); inner.append(bm.verts.new((math.cos(a) * hole, 0, math.sin(a) * hole)))
    for i in range(n): bm.faces.new([outer[i], outer[(i + 1) % n], inner[(i + 1) % n], inner[i]])
    g = finish(name, bm, material, loc, bevel=0.07, seg=3, solid=depth)
    # Nabe + Speichen als eigenes Teil, am Zahnrad befestigt
    hub = cyl(name + 'Hub', R * 0.2, depth * 1.5, 'dark', rot=(math.pi / 2, 0, 0), bevel=0.05); hub.parent = g
    for s in range(4):
        sp = box(f'{name}Spoke{s}', (hole * 2.02, depth * 0.55, R * 0.13), material, bevel=0.04, rot=(0, math.pi * s / 4, 0)); sp.parent = g
    return g
gear('gearA', 2.6, 16, 0.6, 'gold', (0, 0, 5.2))
gear('gearB', 1.75, 11, 0.6, 'hot', (3.2, 0, 7.52))
gear('gearC', 1.5, 9, 0.6, 'chrome', (-3.16, 0, 7.12))
box('stand', (1.3, 0.5, 5.2), 'dark', loc=(0, 0.55, 2.6), bevel=0.16)
box('standFoot', (3.2, 1.4, 0.4), 'dark', loc=(0, 0.55, 0.2), bevel=0.14)
box('armB', (4.0, 0.3, 0.5), 'dark', loc=(1.6, 0.55, 6.36), rot=(0, -0.62, 0), bevel=0.12)
box('armC', (3.8, 0.3, 0.5), 'dark', loc=(-1.58, 0.55, 6.16), rot=(0, 0.55, 0), bevel=0.12)
plate('belt', rrect(12, 0.56, 0.279), 2.2, 'dark', loc=(0, -4, 0.85), bevel=0.05)
plate('beltTrim', rrect(12.16, 0.72, 0.359), 0.14, 'hot', loc=(0, -5.15, 0.85), bevel=0.03)
for i, x in enumerate([-5.72, 5.72]): cyl(f'roller{i}', 0.2, 2.5, 'chrome', loc=(x, -4, 0.85), rot=(math.pi / 2, 0, 0), bevel=0.04)
for i, x in enumerate([-5, 0, 5]):
    for j, y in enumerate([-3.2, -4.8]): cyl(f'leg{i}{j}', 0.12, 0.6, 'plum', loc=(x, y, 0.3), bevel=0.03, segs=16)
export('vertrieb')

# ============ 5. Trichter (KI Recruiting) ============
lathe('funnel', [(4.6, 2.3), (4.5, 2.05), (1.25, -2.1), (1.1, -2.45), (1.1, -3.9)], 'glass', subsurf=1, solid=0.07)
torus('ringTop', 4.62, 0.15, 'glowPink', loc=(0, 0, 2.3))
torus('ringMid', 1.14, 0.1, 'glow', loc=(0, 0, -2.35))
torus('ringEnd', 1.14, 0.08, 'glowPink', loc=(0, 0, -3.9))
export('funnel', ground=False)

# ============ 6. Honigtopf (Ziel) ============
lathe('pot', [(0, 0.12), (2.0, 0.12), (2.25, 0), (2.5, 0.05), (3.15, 0.75), (3.5, 2.2), (3.32, 3.75), (2.7, 4.85), (2.62, 5.15), (2.9, 5.3), (3.05, 5.5), (2.95, 5.75), (2.6, 5.8), (2.4, 5.6), (2.38, 5.2)], 'potPink', subsurf=2)
# Honig: Oberfläche + Tropfen, per Voxel-Remesh organisch verschmolzen
bm = bmesh.new()
def blob(bm, loc, scale):
    r = bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=12, radius=1)['verts']
    bmesh.ops.scale(bm, vec=scale, verts=r); bmesh.ops.translate(bm, vec=loc, verts=r)
blob(bm, (0, 0, 5.62), (2.75, 2.75, 0.3))
for ang, ln, w in [(-70, 2.0, 0.34), (-25, 1.2, 0.3), (20, 2.6, 0.38), (75, 1.5, 0.3), (140, 1.0, 0.28), (200, 1.9, 0.33), (255, 0.9, 0.27)]:
    a = math.radians(ang); x, y = math.cos(a), math.sin(a)
    blob(bm, (x * 2.82, y * 2.82, 5.72), (0.62, 0.62, 0.2))
    for k in range(7):
        t = k / 6; z = 5.6 - ln * t; rr = 3.07 + (0.2 if z > 5.2 else 0) + (0.42 * max(0, 1 - abs(z - 3.0) / 2.6) if z < 5.0 else 0)
        blob(bm, (x * rr, y * rr, z), (w * (0.8 + 0.5 * t * t),) * 2 + (w * 1.1,))
honey = finish('honey', bm, 'honey', smooth=True)
rm = honey.modifiers.new('remesh', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = 0.07; rm.use_smooth_shade = True
sm = honey.modifiers.new('smooth', 'SMOOTH'); sm.iterations = 12; sm.factor = 0.6
plate('emblem', [(x * 0.95, y * 0.95) for x, y in [(math.cos(math.radians(60 * i + 30)), math.sin(math.radians(60 * i + 30))) for i in range(6)]], 0.2, 'glow', loc=(0, -3.5, 2.6), bevel=0.05)
plate('emblemIn', [(x * 0.66, y * 0.66) for x, y in [(math.cos(math.radians(60 * i + 30)), math.sin(math.radians(60 * i + 30))) for i in range(6)]], 0.26, 'potPink', loc=(0, -3.5, 2.6), bevel=0.04)
# Honiglöffel
cyl('dipStick', 0.11, 5.2, 'wood', loc=(0, 0, 2.9), bevel=0.04, segs=20)
prof = [(0, 0.0)]
for i in range(5): z = 0.1 + i * 0.3; r = 0.56 - abs(i - 2) * 0.1; prof += [(r * 0.6, z), (r, z + 0.08), (r, z + 0.16), (r * 0.6, z + 0.24)]
prof.append((0, 1.6))
lathe('dipHead', prof, 'wood', subsurf=1)
dip = bpy.data.objects.new('dipper', None); bpy.context.collection.objects.link(dip); made.append(dip)
for n in ('dipStick', 'dipHead'): bpy.data.objects[n].parent = dip
dip.location = (0.6, -0.2, 5.3); dip.rotation_euler = (0, 0.35, 0)
export('honeypot')

# ============ 7. Bausatz: Kleinteile, die three.js vervielfältigt ============
cyl('coin', 0.62, 0.18, 'gold', bevel=0.05, segs=40)
torus('coinRim', 0.5, 0.035, 'gold', loc=(0, 0, 0.09)).parent = bpy.data.objects['coin']
hexprism('hexItem', 0.6, 0.6, 'gold'); bpy.data.objects['hexItem'].location = (0, 0, -0.3)
hexprism('pillar', 0.5, 1.0, 'plum', bevel=0.06)
hexprism('bar', 0.68, 1.0, 'hot', bevel=0.09)
hexprism('tile', 0.8, 0.5, 'plum', bevel=0.08)
bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.74); finish('gem', bm, 'gem', bevel=0.035, seg=2, smooth=True)
lathe('pawn', [(0, 0), (0.44, 0), (0.46, 0.08), (0.36, 0.2), (0.2, 0.7), (0.3, 0.84), (0.16, 0.92), (0.3, 1.02), (0.33, 1.2), (0.24, 1.38), (0, 1.45)], 'white', subsurf=2, steps=32)
hp = []
for i in range(48):
    t = math.tau * i / 48; hp.append((0.062 * 16 * math.sin(t) ** 3, 0.062 * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) + 0.15))
plate('heart', hp, 0.5, 'hot', bevel=0.2, seg=6)
plate('play', [(-0.5, 0.72), (-0.5, -0.72), (0.78, 0)], 0.36, 'gold', bevel=0.16, seg=6)
plate('card', rrect(1.9, 1.3, 0.24), 0.14, 'white', bevel=0.05)
plate('cardLine', rrect(1.2, 0.14, 0.069), 0.02, 'hot', loc=(-0.15, -0.08, -0.32), bevel=0).parent = bpy.data.objects['card']
plate('cardPic', rrect(1.5, 0.55, 0.12), 0.02, 'pink', loc=(0, -0.08, 0.2), bevel=0).parent = bpy.data.objects['card']
# Podest (SEO)
for i, (x, h, m) in enumerate([(0, 2.2, 'gold'), (-1.95, 1.4, 'pink'), (1.95, 0.9, 'plum')]):
    hexprism(f'podium{i}', 1.05, h, m, loc=(x, 0, 0), bevel=0.1)
export('kit', isolate=True)
