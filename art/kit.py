"""Modelling tools shared by every city's kit: simple shapes, contact shading and export.

Shapes are described in game space: x right, y up, z towards the camera, in metres.
"""
import math
import os
import random

import bpy  # first: it makes bmesh and mathutils available
import bmesh
from mathutils import Euler, Matrix, Vector

STOREY = 3.2
AXES = {'+x': (0, 1), '-x': (0, -1), '+y': (1, 1), '-y': (1, -1), '+z': (2, 1), '-z': (2, -1)}


def side_of(n):
    i = max(range(3), key=lambda k: abs(n[k]))
    return ('+' if n[i] > 0 else '-') + 'xyz'[i]


class Model:
    """Collects simple shapes, each painted with one tile of the shared sheet."""

    def __init__(self, name, tiles, walls, floors):
        self.name = name
        self.tiles, self.walls, self.floors = tiles, walls, floors
        self.rng = random.Random(name)
        self.bm = bmesh.new()
        self.uv = self.bm.loops.layers.uv.new('UVMap')
        self.tint = self.bm.loops.layers.float_color.new('Tint')
        self.place = Matrix()

    def _paint(self, face, tile, coords, tint):
        """coords: 0..1 positions inside the tile, one for each corner."""
        k = self.tiles.index(tile)
        col, row, pad = k % 4, k // 4, 0.012
        for loop, (u, v) in zip(face.loops, coords):
            u, v = pad + u * (1 - 2 * pad), pad + v * (1 - 2 * pad)
            loop[self.uv].uv = ((col + u) / 4, 1 - (row + 1 - v) / 4)
            loop[self.tint] = (tint, tint, tint, 1)

    def box(self, at, size, tile, faces=None, skip='', bevel=0.0, rot=(0, 0, 0), tint=1.0, scale=2.0):
        """faces: {'+z': 'fan'} stretches a whole tile over that side; skip: sides left out."""
        faces = faces or {}
        b = bmesh.new()
        bmesh.ops.create_cube(b, size=1)
        bmesh.ops.scale(b, vec=size, verts=b.verts)
        if bevel:
            bmesh.ops.bevel(b, geom=list(b.edges), offset=bevel, segments=1, affect='EDGES')
        m = self.place @ Matrix.Translation(at) @ Euler(rot).to_matrix().to_4x4()
        b.normal_update()
        ou, ov = self.rng.random(), self.rng.random()
        for f in b.faces:
            side = side_of(f.normal)
            flat = max(abs(c) for c in f.normal) > 0.99
            if side in skip.split() and flat:
                continue
            i, sign = AXES[side]
            ua, va = [(2, 1), (0, 2), (0, 1)][i]
            whole = side in faces
            coords = []
            for v in f.verts:
                u, w = v.co[ua] / size[ua] + 0.5, v.co[va] / size[va] + 0.5
                if (i == 0 and sign > 0) or (i == 2 and sign < 0):
                    u = 1 - u
                if i == 1:
                    w = 1 - w
                if not whole:
                    su, sv = min(1, size[ua] / scale), min(1, size[va] / scale)
                    u, w = u * su + ou * (1 - su), w * sv + ov * (1 - sv)
                coords.append((u, w))
            nf = self.bm.faces.new([self.bm.verts.new(m @ v.co) for v in f.verts])
            self._paint(nf, faces.get(side, tile), coords, tint)
        b.free()

    def tube(self, a, b, r, tile, seg=8, r2=None, caps='', tint=1.0):
        """Round bar from a to b. caps: 'a', 'b' or 'ab'."""
        a, b = Vector(a), Vector(b)
        r2 = r if r2 is None else r2
        axis = (b - a).normalized()
        side = axis.cross(Vector((0, 0, 1)) if abs(axis.z) < 0.9 else Vector((1, 0, 0))).normalized()
        up = axis.cross(side)
        ring = []
        for end, rad in ((a, r), (b, r2)):
            ring.append([self.bm.verts.new(self.place @ (end + (side * math.cos(t) + up * math.sin(t)) * rad))
                         for t in (k / seg * math.tau for k in range(seg))])
        length = min(1, (b - a).length / 2)
        # Wide drums show the tile several times, mirrored so the joins match.
        reps = next(n for n in (4, 2, 1) if n == 1 or (seg % n == 0 and max(r, r2) * math.tau > n * 1.2))
        around = [1 - abs(1 - (k * reps / seg) % 2) if reps > 1 else k / seg for k in range(seg + 1)]
        for k in range(seg):
            n = (k + 1) % seg
            f = self.bm.faces.new([ring[0][k], ring[0][n], ring[1][n], ring[1][k]])
            f.smooth = True
            u0, u1 = around[k], around[k + 1]
            self._paint(f, tile, [(u0, 0), (u1, 0), (u1, length), (u0, length)], tint)
        circle = [(0.5 + 0.5 * math.cos(k / seg * math.tau), 0.5 + 0.5 * math.sin(k / seg * math.tau)) for k in range(seg)]
        for name, vs in (('a', ring[0][::-1]), ('b', ring[1])):
            if name in caps:
                f = self.bm.faces.new([self.bm.verts.new(v.co) for v in vs])
                self._paint(f, tile, circle, tint)

    def sheet(self, corners, tile, part=(0, 0, 1, 1), tint=1.0, rows=1, cloth=True):
        """A flat piece seen from both sides. corners: top left, top right, bottom right, bottom left.
        part picks a piece of the tile; cloth sways in the wind, more towards the bottom of the tile."""
        tl, tr, br, bl = (Vector(c) for c in corners)
        u0, v0, u1, v1 = part
        for k in range(rows):
            a, b = k / rows, (k + 1) / rows
            pts = [(bl, tl, b, u0), (br, tr, b, u1), (br, tr, a, u1), (bl, tl, a, u0)]
            f = self.bm.faces.new([self.bm.verts.new(self.place @ top.lerp(low, t)) for low, top, t, _ in pts])
            self._paint(f, tile, [(u, v1 + (v0 - v1) * t) for _, _, t, u in pts], tint)
            f.smooth = True
            if cloth:
                f.material_index = 2

    def wall(self, corner, along, width, columns, top, bottom, shade=True):
        """A storeys-high wall: one strip for each named wall piece, lined up with the roof."""
        corner, along = Vector(corner), Vector(along)
        w = width / len(columns)
        marks = [(top, 1.0), (top - 16, 0.92), (top - 40, 0.45), (bottom, 0.22)]
        for c, name in enumerate(columns):
            u0 = (self.walls.index(name) + 0.012) / len(self.walls)
            u1 = (self.walls.index(name) + 0.988) / len(self.walls)
            p0, p1 = corner + along * w * c, corner + along * w * (c + 1)
            for (y1, t1), (y0, t0) in zip(marks, marks[1:]):
                pts = [(p0, y0, u0, t0), (p1, y0, u1, t0), (p1, y1, u1, t1), (p0, y1, u0, t1)]
                f = self.bm.faces.new([self.bm.verts.new(self.place @ Vector((p.x, y, p.z))) for p, y, _, _ in pts])
                f.material_index = 1
                for loop, (_, y, u, t) in zip(f.loops, pts):
                    loop[self.uv].uv = (u, 1 + (y - top) / (STOREY * self.floors))
                    t = t if shade else 1
                    loop[self.tint] = (t, t, t, 1)

    def wall_box(self, at, size, name='concrete'):
        """A plain block painted with a wall piece, for the far-away buildings."""
        x, y, z = at
        sx, sy, sz = size
        before = len(self.bm.faces)
        self.box(at, size, 'concrete', skip='-y -z')
        self.bm.faces.ensure_lookup_table()
        for f in self.bm.faces[before:]:
            f.material_index = 1
            for loop in f.loops:
                u, v = loop[self.uv].uv
                loop[self.uv].uv = ((self.walls.index(name) + 0.1 + (u * 4 % 1) * 0.8) / len(self.walls), 0.33 + (v * 4 % 1) * 0.1)

    def finish(self, materials, ground):
        mesh = bpy.data.meshes.new(self.name)
        self.bm.transform(Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
        bmesh.ops.remove_doubles(self.bm, verts=self.bm.verts, dist=0)
        self.bm.to_mesh(mesh)
        self.bm.free()
        used = sorted({p.material_index for p in mesh.polygons})
        for i in used:
            mesh.materials.append(materials[i])
        for p in mesh.polygons:
            p.material_index = used.index(p.material_index)
        obj = bpy.data.objects.new(self.name, mesh)
        obj['ground'] = ground
        bpy.context.collection.objects.link(obj)
        return obj


# ------------------------------------------------------------------ Blender scene
def image(path, linear=False):
    img = bpy.data.images.load(path)
    if linear:
        img.colorspace_settings.name = 'Non-Color'
    return img


def material(name, sheet, folder):
    """Only the name reaches the game; the textures here make the .blend look right when opened."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes['Principled BSDF']

    def tex(file, linear=False):
        node = nt.nodes.new('ShaderNodeTexImage')
        node.image = image(os.path.join(folder, file), linear)
        return node
    shade = nt.nodes.new('ShaderNodeVertexColor')
    shade.layer_name = 'Shade'
    mul = nt.nodes.new('ShaderNodeMix')
    mul.data_type, mul.blend_type = 'RGBA', 'MULTIPLY'
    mul.inputs['Factor'].default_value = 1
    nt.links.new(tex(f'{sheet}_color.webp').outputs['Color'], mul.inputs['A'])
    nt.links.new(shade.outputs['Color'], mul.inputs['B'])
    nt.links.new(mul.outputs['Result'], bsdf.inputs['Base Color'])
    split = nt.nodes.new('ShaderNodeSeparateColor')
    nt.links.new(tex(f'{sheet}_orm.webp', True).outputs['Color'], split.inputs['Color'])
    nt.links.new(split.outputs['Green'], bsdf.inputs['Roughness'])
    nt.links.new(split.outputs['Blue'], bsdf.inputs['Metallic'])
    bump = nt.nodes.new('ShaderNodeNormalMap')
    nt.links.new(tex(f'{sheet}_normal.webp', True).outputs['Color'], bump.inputs['Color'])
    nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    nt.links.new(tex(f'{sheet}_glow.webp').outputs['Color'], bsdf.inputs['Emission Color'])
    bsdf.inputs['Emission Strength'].default_value = 1.2
    return mat


def bake_shading(objects):
    """Contact shading, stored in the corners of each model so it costs nothing to draw."""
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 48
    sc.render.bake.target = 'VERTEX_COLORS'
    sc.world = sc.world or bpy.data.worlds.new('World')
    sc.world.light_settings.distance = 2.5
    bpy.ops.mesh.primitive_plane_add(size=40)
    ground = bpy.context.object
    for o in objects:
        o.hide_render = True
    for o in objects:
        mesh = o.data
        shade = mesh.color_attributes.new('Shade', 'FLOAT_COLOR', 'CORNER')
        mesh.color_attributes.active_color = shade
        o.hide_render = False
        ground.hide_render = not o['ground']
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.bake(type='AO')
        o.hide_render = True
        shade, tint = mesh.color_attributes['Shade'], mesh.color_attributes['Tint']
        for s, t in zip(shade.data, tint.data):
            v = (0.28 + 0.72 * min(1, s.color[0])) * t.color[0]
            s.color = (v, v, v, 1)
        mesh.color_attributes.remove(tint)
        mesh.color_attributes.active_color = mesh.color_attributes['Shade']
    bpy.data.objects.remove(ground)
    for o in objects:
        o.hide_render = False


def export(objects, out, blend):
    """Bakes the shading, writes kit.glb for the game and saves a tidy .blend."""
    bake_shading(objects)
    for o in objects:
        print(f'{o.name:14s} {sum(len(p.vertices) - 2 for p in o.data.polygons):6d} triangles')
    bpy.ops.export_scene.gltf(
        filepath=os.path.join(out, 'kit.glb'), export_format='GLB', export_image_format='NONE',
        export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_yup=True,
        export_animations=False, export_extras=False)
    # Lay the pieces out side by side for anyone opening the file in Blender.
    x = 0
    for o in objects:
        w = o.dimensions.x
        o.location.x = x + w / 2
        x += w + 2
    sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN'))
    sun.data.energy = 3
    sun.rotation_euler = (0.9, 0, 0.6)
    bpy.context.collection.objects.link(sun)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=blend, compress=True)
    bpy.ops.file.make_paths_relative()
    bpy.ops.wm.save_mainfile()
