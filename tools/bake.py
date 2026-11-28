# Gemeinsame Aufbereitung vor dem Export: Modifikatoren anwenden, Würfel-UVs anlegen,
# Umgebungsverschattung (AO) mit Cycles in die Eckpunktfarben backen.
import bpy, bmesh, math
import numpy as np

def setup():
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = 48
    if sc.world is None: sc.world = bpy.data.worlds.new('w')
    sc.world.light_settings.distance = 2.5

def box_uv(me):
    """UVs per Würfelprojektion in Objektkoordinaten: gleichmäßige Texturdichte ohne Abwickeln"""
    n = len(me.loops)
    if n == 0: return
    co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    vi = np.empty(n, dtype=np.int32); me.loops.foreach_get('vertex_index', vi)
    ln = np.empty(len(me.polygons) * 3); me.polygons.foreach_get('normal', ln); ln = ln.reshape(-1, 3)
    tot = np.empty(len(me.polygons), dtype=np.int32); me.polygons.foreach_get('loop_total', tot)
    pn = np.repeat(ln, tot, axis=0)
    ax = np.argmax(np.abs(pn), axis=1)
    p = co[vi]
    u = np.where(ax == 0, p[:, 1], p[:, 0]); v = np.where(ax == 2, p[:, 1], p[:, 2])
    uvl = me.uv_layers.new(name='UVMap') if not me.uv_layers else me.uv_layers[0]
    uvl.data.foreach_set('uv', np.stack([u, v], axis=1).ravel())

def process(objs, ground=True, isolate=False, floor_z=0.0):
    setup()
    dg = bpy.context.evaluated_depsgraph_get()
    meshes = [o for o in objs if o.type == 'MESH']
    for o in meshes:  # Modifikatoren fest anwenden
        if o.modifiers:
            new = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
            o.modifiers.clear(); o.data = new
    bpy.context.view_layer.update()
    for o in meshes:
        if not any(m and m.name == 'screen' for m in o.data.materials): box_uv(o.data)  # Bildschirm behält seine Bild-UVs
    gp = None
    if ground:
        bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, floor_z)); gp = bpy.context.object
    def is_glass(o): return any(m and m.name in ('glass', 'glow', 'glowPink', 'flame', 'screen') for m in o.data.materials)
    for o in meshes: o.hide_render = is_glass(o)
    for o in meshes:
        if is_glass(o): continue
        if isolate:
            for q in meshes: q.hide_render = q is not o and not (q.parent is o or o.parent is q)
        me = o.data
        attr = me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
        me.color_attributes.active_color = attr; me.color_attributes.render_color_index = 0
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        try:
            bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
            c = np.empty(len(attr.data) * 4); attr.data.foreach_get('color', c); c = c.reshape(-1, 4)
            c[:, :3] = 0.3 + 0.7 * np.clip(c[:, :3] * 1.15, 0, 1) ** 1.3; attr.data.foreach_set('color', c.ravel())
        except Exception as e:
            print('BAKE FAILED', o.name, e)
    for o in meshes: o.hide_render = False
    if gp: bpy.data.objects.remove(gp, do_unlink=True)

def export_glb(path, objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    kw = dict(filepath=path, export_format='GLB', export_apply=True, export_yup=True, use_selection=True)
    try: bpy.ops.export_scene.gltf(**kw, export_vertex_color='ACTIVE', export_all_vertex_colors=False)
    except TypeError: bpy.ops.export_scene.gltf(**kw)
