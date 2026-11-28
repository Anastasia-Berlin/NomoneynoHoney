# Blender-Skript: Pink-Chrom-Rakete nach dem Markenbild. Aufruf: Blender -b -P tools/rocket.py
import bpy, bmesh, math, os
bpy.ops.wm.read_factory_settings(use_empty=True)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'models', 'rocket.glb')

def mat(name):
    m = bpy.data.materials.new(name); return m

def lathe(name, profile, material, steps=64, subsurf=2):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    vs = [bm.verts.new((x, 0, z)) for x, z in profile]
    for a, b in zip(vs, vs[1:]): bm.edges.new((a, b))
    bmesh.ops.spin(bm, geom=bm.verts[:] + bm.edges[:], cent=(0, 0, 0), axis=(0, 0, 1), angle=math.tau, steps=steps, use_duplicate=False)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    if subsurf: ob.modifiers.new('sub', 'SUBSURF').levels = subsurf
    for p in me.polygons: p.use_smooth = True
    me.materials.append(material); return ob

chrome, hot, glass, dark, flame = mat('chrome'), mat('hot'), mat('glass'), mat('dark'), mat('flame')

# Rumpf: bauchige Tropfenform (x = Radius, z = Höhe)
body = lathe('body', [(0.0, 6.0), (0.18, 5.9), (0.5, 5.45), (0.85, 4.7), (1.08, 3.8), (1.15, 2.9), (1.08, 2.0), (0.9, 1.25), (0.68, 0.75), (0.6, 0.55)], chrome)
lathe('collar', [(0.6, 0.6), (0.72, 0.5), (0.74, 0.3), (0.66, 0.2), (0.55, 0.22)], hot)
lathe('nozzle', [(0.5, 0.3), (0.62, -0.05), (0.72, -0.35), (0.66, -0.4), (0.5, -0.1), (0.3, 0.1)], dark)
lathe('band', [(1.1, 4.25), (1.17, 4.2), (1.2, 4.05), (1.17, 3.9), (1.1, 3.88)], hot, subsurf=1)
lathe('flame', [(0.0, -2.9), (0.2, -2.0), (0.42, -1.1), (0.5, -0.5), (0.4, -0.2), (0.0, -0.15)], flame)

# Bullauge
bpy.ops.mesh.primitive_torus_add(major_radius=0.46, minor_radius=0.1, major_segments=48, minor_segments=16, location=(0, -1.1, 3.0), rotation=(math.pi / 2, 0, 0))
ring = bpy.context.object; ring.name = 'port_ring'; ring.data.materials.append(hot); bpy.ops.object.shade_smooth()
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.42, segments=32, ring_count=16, location=(0, -1.0, 3.0))
gl = bpy.context.object; gl.name = 'port_glass'; gl.scale = (1, 0.45, 1); gl.data.materials.append(glass); bpy.ops.object.shade_smooth()

# Drei geschwungene Flossen
def fin(angle):
    pts = [(0.75, 1.9), (1.2, 1.5), (1.75, 0.6), (1.95, -0.25), (1.6, -0.1), (1.15, 0.35), (0.7, 0.6)]
    me = bpy.data.meshes.new('fin'); bm = bmesh.new()
    vs = [bm.verts.new((x, 0, z)) for x, z in pts]; bm.faces.new(vs)
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new('fin', me); bpy.context.collection.objects.link(ob)
    s = ob.modifiers.new('solid', 'SOLIDIFY'); s.thickness = 0.22; s.offset = 0
    b = ob.modifiers.new('bevel', 'BEVEL'); b.width = 0.09; b.segments = 4
    ob.modifiers.new('sub', 'SUBSURF').levels = 1
    for p in me.polygons: p.use_smooth = True
    ob.rotation_euler = (0, 0, angle); me.materials.append(hot)
for i in range(3): fin(i * math.tau / 3 + math.pi / 6)

import sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bake
objs = [o for o in bpy.data.objects]
bake.process(objs, ground=False)
bake.export_glb(OUT, objs)
print('EXPORTED', OUT)
