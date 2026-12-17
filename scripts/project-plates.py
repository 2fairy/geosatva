"""Render real Sculta GLBs as paired architectural maquettes in Blender.
Run in a dedicated background process with factory settings. No scene is saved.
Blender -b -t 3 --factory-startup --python-exit-code 1 --python scripts/project-plates.py \
  -- output/project-atlas/models output/project-atlas/frames 1120 16 example-16
"""
import sys
import math
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
src, dest = map(Path, args[:2])
width, samples = map(int, args[2:4])
dest.mkdir(parents=True, exist_ok=True)
keys = [k for k in args[4:] if not k.startswith('--')]
if not keys:
    keys = sorted(p.name for p in src.iterdir() if (p / ('geosatva-' + p.name + '.glb')).is_file())


def pigment(name, color, transparency=0, emission=0, rough=.54, metal=0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    wire = mat.node_tree.links.new
    shader = nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Roughness'].default_value = rough
    shader.inputs['Metallic'].default_value = metal
    if name == 'water':
        geometry = nodes.new('ShaderNodeNewGeometry')
        noise = nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = 5.4
        noise.inputs['Detail'].default_value = 3.2
        noise.inputs['Roughness'].default_value = .55
        bump = nodes.new('ShaderNodeBump')
        bump.inputs['Distance'].default_value = .034
        bump.inputs['Strength'].default_value = .47
        wire(geometry.outputs['Position'],noise.inputs['Vector'])
        wire(noise.outputs['Fac'],bump.inputs['Height'])
        wire(bump.outputs['Normal'],shader.inputs['Normal'])
    if emission:
        shader.inputs['Emission Color'].default_value = (*color, 1)
        shader.inputs['Emission Strength'].default_value = emission
    if transparency:
        mix = nodes.new('ShaderNodeMixShader')
        clear = nodes.new('ShaderNodeBsdfTransparent')
        clear.inputs[0].default_value = (.89, .97, .98, 1)
        mix.inputs[0].default_value = transparency
        wire(shader.outputs[0], mix.inputs[1])
        wire(clear.outputs[0], mix.inputs[2])
        wire(mix.outputs[0], nodes['Material Output'].inputs[0])
    return mat


def softbox(name, xyz, energy, size, target, tint):
    light = bpy.data.lights.new(name, 'AREA')
    light.energy, light.shape, light.size, light.color = energy, 'DISK', size, tint
    lamp = bpy.data.objects.new(name, light)
    bpy.context.collection.objects.link(lamp)
    lamp.location = xyz
    lamp.rotation_euler = (Vector(target)-Vector(xyz)).to_track_quat('-Z', 'Y').to_euler()


def wide_edges(obj, point, normal, accent):
    # The ink line follows the actual section of this mesh, including
    # interruptions at doors. It never changes any source or downloadable part.
    m = bmesh.new()
    m.from_mesh(obj.data)
    obj.data.materials.append(accent)
    result = bmesh.ops.bisect_plane(
        m, geom=list(m.verts)+list(m.edges)+list(m.faces), dist=1.e-6,
        plane_co=point, plane_no=normal, clear_outer=True)
    strokes = []
    for edge in result['geom_cut']:
        if not isinstance(edge, bmesh.types.BMEdge) or not edge.is_valid:
            continue
        a, b = [v.co.copy() for v in edge.verts]
        if (b-a).length > .002:
            strokes.append((a, b))
    m.to_mesh(obj.data)
    m.free()
    return strokes


def trace(lines, ink, radius):
    if not lines:
        return
    path = bpy.data.curves.new('section', 'CURVE')
    path.dimensions = '3D'
    path.bevel_depth = radius
    path.bevel_resolution = 0
    path.resolution_u = 1
    for a, b in lines:
        strip = path.splines.new('POLY')
        strip.points.add(1)
        strip.points[0].co = (*a, 1)
        strip.points[1].co = (*b, 1)
    path.materials.append(ink)
    rim = bpy.data.objects.new('lit section', path)
    bpy.context.collection.objects.link(rim)
    rim.visible_shadow = False


def shoot(key):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 3
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 1
    scene.cycles.transparent_max_bounces = 7
    scene.cycles.seed = 934
    scene.render.resolution_x = width
    scene.render.resolution_y = width * 3 // 4
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'JPEG'
    scene.render.image_settings.quality = 91
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.look = 'None'
    scene.view_settings.exposure = 0.
    scene.world = bpy.data.worlds.new('Cool studio')
    scene.world.use_nodes = True
    env = scene.world.node_tree.nodes['Background']
    env.inputs['Color'].default_value = (.84, .93, 1, 1)
    env.inputs['Strength'].default_value = .185
    bpy.ops.import_scene.gltf(filepath=str((src / key / ('geosatva-' + key + '.glb')).absolute()), import_shading='FLAT')
    meshes = [o for o in scene.objects if o.type == 'MESH']
    assert len(meshes) > 2
    # Each maquette keeps the original albedos for recognisable upholstery
    # and furnishings, set into the same pale shell and dark plinth.
    mats = {
        'paper': pigment('architectural plaster', (.556, .594, .602), rough=.29, metal=.22),
        'trim': pigment('fine reveals', (.017, .024, .027), rough=.27, metal=.32),
        'floor': pigment('cast plinth', (.094, .073, .059), rough=.47),
        'frame': pigment('pale birch', (.315, .184, .082), rough=.27, metal=.33),
        'door': pigment('oak', (.094, .048, .025)),
        'leaves': pigment('planting', (.052, .178, .045)),
        'glass': pigment('grey glass', (.007, .057, .082), .14, rough=.13, metal=.51),
        'water': pigment('water', (.004, .295, .382), .27, rough=.17, metal=.23),
        'detail': pigment('model board', (.23, .151, .092)),
        'light': pigment('balsa', (.636, .601, .46)),
        'shadow': pigment('charcoal', (.022, .026, .024)),
        'accent': pigment('section ink', (.043, .99, .21), emission=.55)
    }
    glass = mats['glass'].node_tree
    sky = glass.nodes.new('ShaderNodeTexCoord')
    axis = glass.nodes.new('ShaderNodeSeparateXYZ')
    ramp = glass.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (.007,.044,.051,1)
    ramp.color_ramp.elements[1].color = (.04,.19,.235,1)
    ramp.color_ramp.elements.new(.29).color = (.026,.068,.074,1)
    ramp.color_ramp.elements.new(.36).color = (.165,.32,.341,1)
    glass.links.new(sky.outputs['Reflection'],axis.inputs[0])
    glass.links.new(axis.outputs['Z'],ramp.inputs['Fac'])
    glass.links.new(ramp.outputs[0],glass.nodes['Principled BSDF'].inputs['Base Color'])
    panes = []
    bounds = []
    for obj in meshes:
        name = obj.name
        mesh = obj.data
        mesh.transform(obj.matrix_world)
        obj.matrix_world.identity()
        color = obj.active_material.diffuse_color if obj.active_material else [.6]*4
        lightness = sum(color[:3])/3
        material = {
            'facade':'paper', 'entry':'frame', 'door':'door', 'portal':'frame',
            'seams':'trim', 'lining':'paper', 'glazing':'glass', 'frame':'frame', 'foundation':'floor',
            'terrace_set':'light'
        }.get(name)
        if name.startswith('detail_tent_'):
            material = 'trim' if 'rib' in name or 'matte' in name else ('glass' if key == 'example-10' else 'paper')
        if name.startswith('detail_soil_'):
            material = 'floor'
        elif not material:
            if '_water_' in name:
                material = 'water'
            elif '_glass_' in name:
                material = 'glass'
            elif color[1] > color[0] * 1.18 and color[1] > color[2] * 1.2:
                material = 'leaves'
            elif lightness < .115:
                material = 'shadow'
            elif lightness > .45:
                material = 'light'
            else:
                material = 'detail'
            if material in ('shadow','detail','light') and not name.startswith('detail_tent_'):
                # Quantise only the display palette; the downloadable GLB
                # retains its source colours and individual detail layers.
                tint = tuple(round(min(.72, .011+.78*v),2) for v in color[:3])
                material = 'tone'+str(tint)
                if material not in mats:
                    mats[material] = pigment(material,tint,rough=.52)
        mesh.materials.clear()
        mesh.materials.append(mats[material])
        hull = name in ('facade','seams','frame','entry','door','portal','lining','glazing') or name.startswith('detail_tent_')
        if hull:
            panes.append(obj)
        if name in ('frame','facade') or name.startswith('detail_tent_'):
            bounds.extend([Vector(c) for c in obj.bound_box])
    bpy.context.view_layer.update()
    assert bounds and max(p.z for p in bounds) > 2
    bottom = min((v[2] for o in meshes if o.name in ('foundation','entry') for v in o.bound_box), default=0.)
    top = max(p.z for p in bounds)
    span = max(max(p[a] for p in bounds)-min(p[a] for p in bounds) for a in range(2))
    centre = Vector([(min(p[a] for p in bounds)+max(p[a] for p in bounds))*.5 for a in range(3)])
    # Keep one orthographic projection and identical light for both states.
    azimuth, angle = {
        'example-11':(28,30), 'example-12':(-19,31), 'example-13':(16,35),
        'example-23':(-31,37), 'example-22':(30,38), 'example-24':(27,35),
        'example-26':(-27,37), 'zome-duet':(22,28), 'tria-wings':(-20,31),
        'example-27':(-23,32), 'zd7':(-28,29), 'example-16':(55,30)
    }.get(key, (-29, 34))
    yaw, pitch = map(math.radians, (azimuth,angle))
    towards = Vector((math.sin(yaw), -math.cos(yaw), 0.))
    axis = towards*math.cos(pitch) + Vector((0,0,math.sin(pitch)))
    bpy.ops.object.camera_add()
    cam = scene.camera = bpy.context.object
    cam.data.type = 'ORTHO'
    cam.rotation_euler = (-axis).to_track_quat('-Z','Y').to_euler()
    rot = cam.rotation_euler.to_matrix()
    # Use real extrema, not corners of the dome's bounding box.
    allx, ally = [], []
    for obj in meshes:
        if obj.name.startswith('detail_') and not obj.name.startswith(('detail_soil_', 'detail_tent_', 'detail_stack_')):
            continue
        inv = rot.transposed()
        for v in obj.data.vertices:
            p = inv @ v.co
            allx.append(p.x)
            ally.append(p.y)
    dx, dy = max(allx)-min(allx), max(ally)-min(ally)
    cam.data.ortho_scale = max(dx, dy*4/3)*1.12
    mid = rot @ Vector(((max(allx)+min(allx))/2,(max(ally)+min(ally))/2,0))
    cam.location = mid + axis*40
    print('Plate',key, len(meshes), 'range', round(span,2), round(top,2), 'base',round(bottom,2), 'scale',round(cam.data.ortho_scale,2), flush=True)
    bpy.ops.mesh.primitive_plane_add(size=200, location=(0,0,bottom-.006))
    ground = bpy.context.object
    # Retain soft contact shadows beneath the plinth. The edge of the
    # cyclorama grades all the way to paper white, even at oblique angles.
    paper = pigment('white cyclorama', (1.,1.,1.), emission=.4)
    ground.data.materials.append(paper)
    nodes, wire = paper.node_tree.nodes, paper.node_tree.links.new
    geom = nodes.new('ShaderNodeNewGeometry')
    length = nodes.new('ShaderNodeVectorMath')
    length.operation = 'DISTANCE'
    length.inputs[1].default_value = (centre.x, centre.y,bottom)
    wire(geom.outputs['Position'],length.inputs[0])
    ramp = nodes.new('ShaderNodeMapRange')
    ramp.inputs['From Min'].default_value = span*.61
    ramp.inputs['From Max'].default_value = span*.97
    ramp.inputs['To Min'].default_value = .65
    ramp.inputs['To Max'].default_value = 1.
    wire(length.outputs['Value'],ramp.inputs['Value'])
    wire(ramp.outputs['Result'],nodes['Principled BSDF'].inputs['Emission Strength'])
    softbox('window',(-8,-8,14),890,4,(0,0,1),(1,.95,.89))
    softbox('edge',(8,4,8),900,3,(0,0,2),(.77,.86,1))
    sun_data = bpy.data.lights.new('daylight', 'SUN')
    sun_data.energy = 2.67
    sun_data.angle = .082
    sun = bpy.data.objects.new('daylight',sun_data)
    scene.collection.objects.link(sun)
    sun.rotation_euler = Vector((.77,.25,-.645)).to_track_quat('-Z','Y').to_euler()

    def expose(suffix):
        scene.render.filepath = str((dest/(key+'-'+suffix+'.jpg')).absolute())
        bpy.ops.render.render(write_still=True)

    if '--cut-only' not in args:
        expose('shell')
    if '--shell-only' in args:
        return
    normal = Vector((towards.x*.49,towards.y*.49,1.)).normalized()
    point = Vector((centre.x,centre.y,top*.47))
    # A ceiling fastening that belongs to the lifted roof should lift
    # with it, instead of appearing to hover above the furnished level.
    for obj in meshes:
        if obj.name.startswith('detail_stack_'):
            wide_edges(obj,point,normal,mats['accent'])
        if obj.name.startswith('detail_privacy_') and min(c[2] for c in obj.bound_box)>2:
            obj.hide_render = True
        if obj.name.startswith('detail_activities_') and key == 'example-24' and min(c[2] for c in obj.bound_box)>2.35:
            obj.hide_render = True
    outline, bars = [], []
    for obj in panes:
        # Trim the canopy and doorway; keep the approach and stairs intact.
        plane = normal
        if obj.name in ('entry','portal','door'):
            plane = Vector((0,0,1.))
            clip = Vector((0,0,.46))
        else:
            clip = point
        lines = wide_edges(obj, clip, plane, mats['accent'])
        if obj.name in ('facade','glazing','lining') or obj.name.startswith('detail_tent_'):
            outline.extend(lines)
        else:
            bars.extend(lines)
    trace(outline, mats['accent'], span*.00245)
    trace(bars, mats['accent'], span*.00096)
    softbox('cut light', (centre.x, centre.y,top+.34), 305, max(3,span*.48), centre,(.86,1.,.93))
    expose('cut')


for key in keys:
    shoot(key)
