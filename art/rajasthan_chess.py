"""Build the Rajasthan set in Blender and export one reusable GLB per piece.

Run from Blender's Python console with the absolute path to this file, or run
blender --background --python art/rajasthan_chess.py. Forward is Blender -Y
(glTF +Z). The base sits at Z=0 and one board square is one Blender unit.
"""

import math
from pathlib import Path

import bpy
from mathutils import Quaternion, Vector


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "frontend" / "public" / "rajasthan"
PALETTE = {
    "Side Body": ("#edd4aa", 0.08, 0.43),
    "Side Shade": ("#ac714e", 0.10, 0.48),
    "Side Cloth": ("#883a30", 0.06, 0.72),
    "Brocade": ("#7d3c2c", 0.13, 0.60),
    "Antique Gold": ("#ae7840", 0.66, 0.34),
    "Stone Trim": ("#c5a779", 0.08, 0.54),
    "Brass": ("#be9152", 0.62, 0.39),
    "Bone": ("#f7e1b8", 0.04, 0.38),
    "Camel Hide": ("#b7834e", 0.03, 0.67),
    "Camel Shade": ("#805531", 0.03, 0.62),
    "Camel Trim": ("#c28f55", 0.02, 0.72),
    "Mail": ("#55534e", 0.47, 0.69),
    "Plate": ("#9b9987", 0.64, 0.34),
    "Face": ("#aa7350", 0.01, 0.62),
    "Ink": ("#412925", 0.08, 0.48),
}
MATERIALS = {}


def material(name):
    if name not in MATERIALS:
        hex_color, metallic, roughness = PALETTE[name]
        srgb = [int(hex_color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
        rgb = [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in srgb]
        material_name = f"Rajasthan {name}"
        mat = bpy.data.materials.get(material_name) or bpy.data.materials.new(material_name)
        mat.diffuse_color = (*rgb, 1)
        mat.use_nodes = True
        shader = next(node for node in mat.node_tree.nodes if node.type == "BSDF_PRINCIPLED")
        shader.inputs["Base Color"].default_value = mat.diffuse_color
        shader.inputs["Metallic"].default_value = metallic
        shader.inputs["Roughness"].default_value = roughness
        MATERIALS[name] = mat
    return MATERIALS[name]


class Piece:
    def __init__(self, name):
        self.name = name
        collection_name = f"Rajasthan Chess · {name}"
        previous = bpy.data.collections.get(collection_name)
        if previous and previous.get("rajasthan_chess"):
            for obj in list(previous.objects):
                bpy.data.objects.remove(obj, do_unlink=True)
            bpy.data.collections.remove(previous)
        self.collection = bpy.data.collections.new(collection_name)
        self.collection["rajasthan_chess"] = True
        bpy.context.scene.collection.children.link(self.collection)

    def part(self, label, finish, smooth=False, bevel=0):
        obj = bpy.context.object
        obj.name = label
        for collection in list(obj.users_collection):
            collection.objects.unlink(obj)
        self.collection.objects.link(obj)
        obj.data.materials.append(material(finish))
        if smooth:
            for poly in obj.data.polygons:
                poly.use_smooth = True
        if bevel:
            edge = obj.modifiers.new("Rounded edges", "BEVEL")
            edge.width = bevel
            edge.segments = 3
        return obj

    def oval(self, label, location, radii, finish, tilt=0):
        detail = 10 if max(radii) < .028 else 20
        bpy.ops.mesh.primitive_uv_sphere_add(segments=detail, ring_count=detail // 2 + 2, location=location)
        obj = self.part(label, finish, smooth=True)
        obj.scale = radii
        obj.rotation_euler.y = tilt
        return obj

    def block(self, label, location, size, finish, bevel=0.012):
        bpy.ops.mesh.primitive_cube_add(size=1, location=location)
        bpy.context.object.scale = size
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        return self.part(label, finish, bevel=bevel)

    def taper(self, label, start, end, lower, upper, finish, sides=20):
        start, end = Vector(start), Vector(end)
        axis = end - start
        bpy.ops.mesh.primitive_cone_add(vertices=sides, radius1=lower, radius2=upper,
                                      depth=axis.length, location=(start + end) / 2)
        obj = self.part(label, finish)
        obj.rotation_mode = "QUATERNION"
        obj.rotation_quaternion = axis.to_track_quat("Z", "Y")
        for poly in obj.data.polygons:
            poly.use_smooth = len(poly.vertices) == 4 and sides >= 12
        return obj

    def tube(self, label, points, radii, finish, axis_hint=(1, 0, 0)):
        # Ring planes follow the centerline, keeping the trunk and folds round.
        points = [Vector(path_point) for path_point in points]
        vertices = []
        sides = 10
        for index, (point, radius) in enumerate(zip(points, radii)):
            tangent = (points[min(index + 1, len(points) - 1)] - points[max(0, index - 1)]).normalized()
            u = tangent.cross(Vector(axis_hint)).normalized()
            v = tangent.cross(u)
            for side in range(sides):
                theta = side * math.tau / sides
                vertices.append(point + radius * (u * math.cos(theta) + v * math.sin(theta)))
        faces = [tuple(reversed(range(sides)))]
        for ring in range(len(points) - 1):
            for side in range(sides):
                a = ring * sides + side
                b = ring * sides + (side + 1) % sides
                faces.append((a, b, b + sides, a + sides))
        faces.append(tuple(range(len(vertices) - sides, len(vertices))))
        mesh = bpy.data.meshes.new(label)
        mesh.from_pydata(vertices, [], faces)
        mesh.update()
        obj = bpy.data.objects.new(label, mesh)
        self.collection.objects.link(obj)
        mesh.materials.append(material(finish))
        for poly in mesh.polygons:
            poly.use_smooth = len(poly.vertices) == 4

    def loft(self, label, profile, finish, v=(0, 1, 0)):
        """Build a smooth solid from elliptical cross sections."""
        segments = 24
        forward = Vector(v)
        vertices = []
        for location, (width, depth) in profile:
            center = Vector(location)
            for i in range(segments):
                theta = i / segments * math.tau
                vertices.append(center + Vector((math.cos(theta) * width, 0, 0))
                                + forward * (math.sin(theta) * depth))
        faces = [tuple(reversed(range(segments)))]
        for row in range(len(profile) - 1):
            for i in range(segments):
                a = row * segments + i
                b = row * segments + (i + 1) % segments
                faces.append((a, b, b + segments, a + segments))
        faces.append(tuple(range(len(vertices) - segments, len(vertices))))
        # The longitudinal profiles proceed toward -Y or +Y depending on the part.
        axis = Vector(profile[-1][0]) - Vector(profile[0][0])
        if Vector((1, 0, 0)).cross(forward).dot(axis) < 0:
            faces = [tuple(reversed(face)) for face in faces]
        mesh = bpy.data.meshes.new(label)
        mesh.from_pydata(vertices, [], faces)
        mesh.update()
        obj = bpy.data.objects.new(label, mesh)
        self.collection.objects.link(obj)
        mesh.materials.append(material(finish))
        for poly in mesh.polygons:
            poly.use_smooth = len(poly.vertices) == 4

    def plinth(self, radius):
        self.taper("Plinth foot", (0, 0, 0), (0, 0, .06), radius - .014, radius, "Side Shade", 32)
        self.taper("Brass molding", (0, 0, .06), (0, 0, .079), radius, radius - .006, "Brass", 32)
        self.taper("Plinth deck", (0, 0, .079), (0, 0, .126), radius - .006, radius - .037, "Side Body", 32)
        self.taper("Inset plinth ring", (0, 0, .126), (0, 0, .132), radius - .047, radius - .049, "Side Shade", 32)

    def export(self, display_x):
        OUTPUT.mkdir(parents=True, exist_ok=True)
        parts = list(self.collection.objects)
        depsgraph = bpy.context.evaluated_depsgraph_get()
        bpy.ops.object.select_all(action="DESELECT")
        baked = []
        for part in parts:
            mesh = bpy.data.meshes.new_from_object(part.evaluated_get(depsgraph))
            obj = bpy.data.objects.new(part.name + " export", mesh)
            bpy.context.scene.collection.objects.link(obj)
            obj.matrix_world = part.matrix_world
            obj.select_set(True)
            baked.append(obj)
        bpy.context.view_layer.objects.active = baked[0]
        bpy.ops.object.join()
        export_mesh = bpy.context.object
        export_mesh.name = self.name
        bpy.context.scene.cursor.location = (0, 0, 0)
        bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
        bpy.ops.export_scene.gltf(filepath=str(OUTPUT / f"{self.name.lower()}.glb"),
                                  export_format="GLB", use_selection=True)
        bpy.data.objects.remove(export_mesh, do_unlink=True)
        for part in parts:
            part.location.x += display_x


def rook():
    p = Piece("Rook")
    p.plinth(.432)
    carved_plinth(p, .43)

    p.loft("Elephant torso", [
        ((0, .32, .46), (.123, .139)), ((0, .232, .492), (.204, .185)),
        ((0, .112, .497), (.243, .198)), ((0, -.035, .497), (.23, .189)),
        ((0, -.147, .518), (.19, .178)),
    ], "Side Body", (0, 0, 1))
    for side in (-1, 1):
        for index, y in enumerate((-.173, .198)):
            x = side * (.158 + .008 * index)
            p.loft("Sculpted elephant leg", [
                ((x, y, .143), (.072, .076)), ((x, y, .202), (.075, .08)),
                ((x * 1.05, y+.019, .29), (.062, .07)),
                ((x * .98, y+.008, .38), (.081, .086)),
                ((x * .81, y, .475), (.103, .115)),
            ], "Side Body")
            for toe in (-1, 0, 1):
                p.oval("Elephant toenail", (x + toe * .034, y - .069, .162),
                       (.013, .014, .018), "Stone Trim")
            p.taper("Gilt anklet", (x, y+.004, .194), (x, y+.005, .213), .076, .074, "Antique Gold")

    p.loft("Elephant skull and cheeks", [
        ((0, -.24, .397), (.104, .094)), ((0, -.249, .487), (.138, .106)),
        ((0, -.219, .565), (.163, .128)), ((0, -.205, .628), (.139, .126)),
        ((0, -.199, .68), (.078, .089)), ((0, -.202, .698), (.026, .05)),
    ], "Side Body")
    trunk = [(0, -.306, .539), (0, -.354, .499), (0, -.403, .432), (0, -.431, .36),
             (0, -.439, .292), (0, -.419, .242), (0, -.384, .219), (0, -.34, .224),
             (0, -.303, .25), (0, -.297, .288), (0, -.313, .308)]
    p.tube("Raised curled trunk", trunk,
           [.082, .079, .064, .052, .048, .043, .04, .035, .032, .028, .025], "Side Body")
    for i, (width, y, z) in enumerate(((.054,-.417,.456),(.051,-.438,.424),(.045,-.455,.393),
                                       (.041,-.469,.36),(.036,-.474,.33),(.032,-.477,.299))):
        p.tube("Stone folds across the trunk", [
            (-width, y+.019, z+.004), (-width*.55, y, z),
            (0, y-.005, z-.004), (width*.55, y, z), (width, y+.019, z+.004),
        ], [.0032, .004, .0045, .004, .0032], "Stone Trim")
    p.oval("Trunk tip opening", (0, -.318, .313), (.018, .011, .011), "Stone Trim")
    p.tube("Elephant tail", [(0, .299, .481), (.013, .347, .395), (.019, .342, .318), (.042, .305, .247)],
           [.022, .017, .014, .011], "Stone Trim")
    p.oval("Tail tuft", (.044, .302, .243), (.019, .026, .034), "Side Shade")
    for side in (-1, 1):
        p.loft("Broad folded ear", [
            ((side*.166,-.198,.4),(.025,.031)), ((side*.203,-.184,.433),(.047,.047)),
            ((side*.224,-.169,.491),(.076,.054)), ((side*.213,-.178,.553),(.084,.047)),
            ((side*.179,-.192,.61),(.065,.031)), ((side*.14,-.197,.63),(.023,.024)),
        ], "Side Body")
        p.tube("Carved ear fold", [(side*.16,-.229,.597),(side*.219,-.217,.57),(side*.256,-.208,.539),
                                  (side*.258,-.211,.504),(side*.226,-.224,.463),(side*.202,-.228,.432)],
               [.008,.011,.013,.01,.008,.006], "Stone Trim")
        p.oval("Eye socket relief", (side * .11, -.323, .558), (.042, .015, .025), "Stone Trim")
        p.oval("Small dark elephant eye", (side * .116, -.339, .557), (.019, .008, .011), "Ink")
        p.tube("Sculpted upper eyelid", [(side*.091,-.338,.555),(side*.111,-.35,.57),(side*.138,-.334,.564)],
               [.004,.007,.004], "Side Body")
        p.tube("Swept ivory tusk", [(side*.079,-.289,.453),(side*.119,-.338,.418),
                                   (side*.158,-.403,.405),(side*.195,-.447,.419),
                                   (side*.215,-.471,.448)], [.036,.03,.021,.012,.002], "Bone")
        p.tube("Tusks with fired-gold bands", [(side*.135,-.363,.41),(side*.146,-.38,.408)],
               [.029,.026], "Antique Gold")
        p.loft("Heavy saddlecloth with shaped hem", [
            ((side*.229,.047,.383),(.031,.118)),((side*.238,.045,.408),(.037,.174)),
            ((side*.232,.045,.467),(.057,.193)),((side*.207,.045,.553),(.074,.2)),
            ((side*.163,.049,.626),(.078,.188)),((side*.111,.05,.676),(.069,.15)),
        ], "Brocade")
        for z,y_edge,x_out in [(.424,.164,.266),(.447,.178,.28),(.609,.155,.241)]:
            p.tube("Saddlecloth woven piping", [(side*x_out,.047-y_edge,z+.008),
                                                (side*(x_out+.012),.047,z),
                                                (side*x_out,.047+y_edge,z+.008)],
                   [.007,.009,.007], "Antique Gold")
        for y in (-.088,-.022,.044,.11,.176):
            p.tube("Saddlecloth tassel cords", [(side*.253,y,.422),(side*.263,y,.391),(side*.251,y,.368)],
                   [.006,.009,.007], "Antique Gold")
            p.oval("Silk fringe", (side*.248,y,.365), (.014,.013,.023), "Antique Gold")
            side_sprig(p, side, .282, y, .474, .066)
        p.tube("Breast strap and cheek chain", [(side*.203,-.12,.594),(side*.18,-.24,.572),
                                                (side*.133,-.301,.501),(side*.089,-.323,.466)],
               [.016,.013,.01,.008], "Antique Gold")
        for y,z in [(-.184,.553),(-.22,.525),(-.253,.496)]:
            p.oval("Breast chain boss", (side*.181,y,z), (.019,.016,.017), "Antique Gold")

    p.oval("Elephant forehead brocade", (0,-.3,.638), (.096,.071,.047), "Brocade")
    p.tube("Gilt headcloth edging", [(-.081,-.336,.643),(-.044,-.367,.63),(0,-.375,.61),
                                     (.044,-.367,.63),(.081,-.336,.643)],
           [.01,.009,.011,.009,.01], "Antique Gold")
    p.oval("Forehead medallion", (0,-.369,.643), (.032,.013,.027), "Antique Gold")
    p.oval("Garnet headcloth stone", (0,-.381,.644), (.013,.008,.014), "Side Cloth")
    p.block("Howdah carved teak deck", (0,.055,.677), (.413,.4,.06), "Side Shade", .014)
    p.block("Howdah lower molding", (0,.055,.705), (.435,.42,.024), "Antique Gold", .009)
    for facing in (-1,1):
        y_face=.055+facing*.188
        p.block("Howdah carved breastwork", (0,y_face,.744), (.388,.03,.076), "Brocade", .008)
        p.block("Howdah side breastwork", (facing*.188,.055,.744), (.032,.389,.076), "Brocade", .008)
        for step in range(5):
            x = (step-2)*.071
            p.oval("Howdah rail brass rosette", (x,y_face+facing*.018,.742), (.018,.007,.017), "Antique Gold")
            p.oval("Howdah side rail brass rosette", (facing*.208,.055+x,.742), (.007,.016,.017), "Antique Gold")
        for sign in (-1,1):
            x=sign*.182
            p.taper("Turned howdah column", (x,y_face,.775),(x,y_face,.984),.016,.013,"Antique Gold", 16)
            for z in (.795,.958):
                p.oval("Turned column capital", (x,y_face,z), (.025,.026,.016), "Antique Gold")
        for axis in ("length", "width"):
            arch = []
            for i in range(43):
                t = i / 42
                at = -.182 + t * .364
                shoulders = math.sin(t * math.pi) ** .67
                z = .848 + .082 * shoulders + .0085 * math.sin(t * math.pi * 9) ** 2 * shoulders
                point = (at, y_face + facing * .008, z) if axis == "length" else (facing * .192, .055 + at, z)
                arch.append(point)
            canopy_arch(p, arch, axis, facing)
    p.block("Projecting canopy cornice", (0,.055,.983), (.453,.438,.031), "Antique Gold", .01)
    p.loft("Fluted domed canopy", [
        ((0,.055,1.0),(.206,.203)),((0,.055,1.03),(.191,.185)),
        ((0,.055,1.079),(.135,.131)),((0,.055,1.11),(.075,.073)),
        ((0,.055,1.121),(.018,.018)),
    ], "Antique Gold")
    for i in range(10):
        angle=i*math.tau/10
        p.tube("Raised canopy rib", [(r*math.cos(angle),.055+r*math.sin(angle),z) for r,z in
                                    ((.204,1.013),(.187,1.045),(.133,1.09),(.074,1.116),(.019,1.13))],
               [.007,.0065,.006,.005,.004], "Brass")
    p.oval("Howdah dome finial", (0,.055,1.135), (.02,.019,.023), "Antique Gold")
    p.taper("Finial point", (0,.055,1.146),(0,.055,1.177),.013,.002,"Brass")
    return p


def canopy_arch(p, arch, axis, facing):
    # A continuous pierced timber fascia behind the gilt edge molding.
    offset = Vector((0, -facing * .018, 0) if axis == "length" else (-facing * .018, 0, 0))
    vertices = [Vector(point) for point in arch] + [Vector((x,y,.977)) for x,y,z in arch]
    count = len(vertices)
    row = len(arch)
    vertices += [point + offset for point in vertices]
    faces = []
    for index in range(row-1):
        a, b = index, index+1
        c, d = a+row, b+row
        faces.extend([(a,b,d,c),(a+count,c+count,d+count,b+count),
                      (a,a+count,b+count,b),(c,d,d+count,c+count)])
    faces.extend([(0,row,row+count,count),(row-1,count-1,2*count-1,count+row-1)])
    if (axis == "length" and facing > 0) or (axis == "width" and facing < 0):
        faces = [tuple(reversed(face)) for face in faces]
    mesh = bpy.data.meshes.new("Pierced howdah fascia")
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new("Pierced howdah fascia", mesh)
    p.collection.objects.link(obj)
    mesh.materials.append(material("Antique Gold"))
    p.tube("Raised edge around the cusped arch", arch, [.006] * len(arch), "Brass", axis_hint=(0, 0, 1))


def carved_plinth(p, radius):
    for i in range(16):
        angle=i*math.tau/16
        points=[]
        for offset,z in [(-.082,.029),(-.058,.048),(0,.063),(.058,.048),(.082,.029)]:
            points.append((radius*math.cos(angle+offset),radius*math.sin(angle+offset),z))
        p.tube("Gilt lotus arch on plinth", points, [.004,.005,.006,.005,.004], "Antique Gold")


def side_sprig(p, side, x, y, z, height):
    p.tube("Embroidered vine stem", [(side*x,y-.021,z),(side*(x+.005),y,z+height*.48),
                                    (side*(x-.008),y+.018,z+height)],
           [.003,.0045,.003], "Antique Gold")
    for i in range(3):
        p.oval("Small gold leaf", (side*(x+.003),y+(-1)**i*.014,z+height*(.22+i*.21)),
               (.006,.014,.008), "Antique Gold")


def turban(p, top, scale=1, finish="Side Cloth"):
    p.oval("Turban crown", (0, 0, top - .079 * scale), (.147 * scale, .123 * scale, .085 * scale), finish)
    for layer in range(3):
        z = top + (-.127 + layer * .036) * scale
        points = [(.14 * scale * math.cos(angle), .112 * scale * math.sin(angle),
                   z + .026 * scale * math.cos(angle)) for angle in
                  [step * math.tau / 20 for step in range(21)]]
        p.tube("Wrapped turban fold", points, [.015 * scale] * len(points),
               "Brass" if layer == 0 else "Side Shade")
    p.oval("Turban knot", (.03 * scale, -.111 * scale, top - .087 * scale),
           (.043 * scale, .023 * scale, .037 * scale), finish)


def head(p, center, scale=1):
    p.oval("Carved face", (0, -.009, center), (.085 * scale, .08 * scale, .098 * scale), "Face")
    p.oval("Jaw", (0, -.033, center - .049 * scale),
           (.067 * scale, .056 * scale, .051 * scale), "Face")
    p.oval("Nose bridge", (0, -.087 * scale, center - .005 * scale),
           (.018 * scale, .02 * scale, .03 * scale), "Face")
    for side in (-1, 1):
        p.oval("Ear", (side * .078 * scale, -.007, center - .004 * scale),
               (.017 * scale, .023 * scale, .032 * scale), "Face")
        p.oval("Eye", (side * .035 * scale, -.08 * scale, center + .019 * scale),
               (.014 * scale, .006 * scale, .006 * scale), "Ink")
        p.oval("Moustache", (side * .023 * scale, -.085 * scale, center - .036 * scale),
               (.027 * scale, .01 * scale, .008 * scale), "Ink", side * -.37)


def armor(p, chest=.465, scale=1, center_y=0):
    """Coat of mail with breast, back and flanking plates and riveted edges."""
    p.oval("Mail shoulders", (0, center_y, chest), (.135 * scale, .104 * scale, .103 * scale), "Mail")
    for side in (-1, 1):
        for level in range(3):
            z = chest + (.045 - level * .042) * scale
            x = side * (.088 + (.008 if level == 1 else 0)) * scale
            p.oval("Overlapping shoulder lamella", (x, center_y, z),
                   (.06 * scale, .1 * scale, .028 * scale), "Plate", -side * .36)
    for facing in (-1, 1):
        p.block("Raised cuirass edging", (0, center_y + facing * .086 * scale, chest - .011 * scale),
                (.167 * scale, .046 * scale, .134 * scale), "Brass", .014 * scale)
        p.block("Dark steel torso plate", (0, center_y + facing * .11 * scale, chest - .011 * scale),
                (.146 * scale, .023 * scale, .111 * scale), "Plate", .013 * scale)
        for x in (-.053, .053):
            for z in (-.046, .024):
                p.oval("Armor rivet", (x * scale, center_y + facing * .124 * scale, chest + z * scale),
                       (.009 * scale, .005 * scale, .009 * scale), "Brass")
    for row in range(3):
        for column in range(9):
            angle = (column - 4 + (row % 2) * .36) * .32
            x = .125 * scale * math.sin(angle)
            y = center_y - .122 * scale * math.cos(angle)
            z = chest - (.066 + row * .015) * scale
            p.oval("Mail ring glint", (x, y, z),
                   (.009 * scale, .004 * scale, .006 * scale), "Plate")


def pawn():
    p = Piece("Pawn")
    p.plinth(.276)
    p.loft("Tapered coat over the plinth", [
        ((0, .019, .132), (.122, .101)), ((0, .014, .162), (.137, .113)),
        ((0, .017, .26), (.118, .101)), ((0, .009, .36), (.082, .072)),
        ((0, .003, .411), (.085, .077)),
    ], "Side Body")
    p.taper("Doubled cloth hem", (0, .015, .141), (0, .015, .17), .123, .138, "Side Cloth")
    p.taper("Wrapped waist sash", (0, 0, .347), (0, 0, .387), .087, .091, "Side Cloth")
    p.taper("Narrow gilt sash edging", (0, 0, .383), (0, 0, .394), .091, .09, "Brass")
    for side in (-1, 1):
        p.loft("Tail of the mail coat", [
            ((side * .061, .026, .182), (.055, .071)),
            ((side * .062, .027, .237), (.059, .079)),
            ((side * .055, .024, .303), (.052, .077)),
            ((side * .035, .013, .393), (.043, .066)),
        ], "Mail")
        for row in range(3):
            z = .267 + row * .036
            lames = p.oval("Overlapping steel coat lame", (side * (.080 - row * .007), -.06, z),
                          (.029, .024, .025), "Plate", side * -.22)
            lames.rotation_euler.x = -.22
    p.loft("Slender body of the mail coat", [
        ((0, .012, .386), (.082, .071)),
        ((0, .002, .445), (.087, .082)),
        ((0, -.004, .522), (.111, .085)),
        ((0, .001, .575), (.095, .075)),
        ((0, .008, .601), (.058, .058)),
    ], "Mail")
    for facing in (-1, 1):
        plate = p.oval("Convex polished cuirass", (0, facing * .073, .485),
                       (.096, .023, .092), "Plate")
        plate.rotation_euler.x = facing * -.14
        p.tube("Gilt rolled edge of the cuirass", [
            (0, facing * .075, .573), (.055, facing * .084, .554),
            (.091, facing * .077, .516), (.083, facing * .079, .452),
            (.048, facing * .085, .426), (0, facing * .089, .416),
            (-.048, facing * .085, .426), (-.083, facing * .079, .452),
            (-.091, facing * .077, .516), (-.055, facing * .084, .554),
            (0, facing * .075, .573),
        ], [.007] * 11, "Brass")
        p.oval("Stamped central cuirass boss", (0, facing * .098, .497),
               (.025, .009, .027), "Brass")
    for side in (-1, 1):
        p.tube("Mail-covered bent sleeve", [(side * .085, 0, .55), (side * .116, .008, .507),
                                          (side * .137, -.014, .463), (side * .135, -.055, .415)],
               [.043, .041, .034, .027], "Mail")
        p.oval("Forged shoulder guard", (side * .091, .005, .549),
               (.047, .077, .032), "Plate", side * .34)
        p.oval("Curved steel vambrace", (side * .132, -.029, .453), (.033, .037, .068), "Plate", side * -.09)
        p.oval("Leather glove", (side * .14, -.06, .404), (.021, .025, .029), "Side Shade")
    p.oval("Hanging helmet mail", (0, .008, .605), (.074, .067, .079), "Mail")
    p.loft("Small pointed helmet", [
        ((0, .003, .633), (.07, .069)), ((0, .003, .653), (.073, .071)),
        ((0, .005, .701), (.062, .058)), ((0, .009, .743), (.036, .035)),
        ((0, .011, .777), (.012, .014)), ((0, .013, .79), (.003, .005)),
    ], "Plate")
    p.taper("Wrapped helmet band", (0, .004, .638), (0, .004, .656), .072, .074, "Side Cloth")
    p.taper("Helmet brow rim", (0, .004, .652), (0, .004, .662), .073, .074, "Brass")
    p.block("Helmet nasal ornament", (0, -.066, .633), (.02, .016, .057), "Brass", .006)
    p.oval("Helmet finial", (0, .01, .789), (.014, .015, .025), "Brass")
    p.oval("Shadow under the helmet", (0, -.056, .62), (.048, .016, .026), "Ink")
    center_x, center_z = .101, .425
    p.taper("Dhal bronze rim", (center_x, -.128, center_z), (center_x, -.181, center_z),
            .137, .153, "Brass", 32)
    p.oval("Domed dark dhal", (center_x, -.188, center_z), (.144, .042, .144), "Side Shade")
    for side in (-1, 1):
        for pole in (-1, 1):
            p.oval("Dhal boss", (center_x + .046 * side, -.222, center_z + .046 * pole),
                   (.020, .013, .021), "Brass")
    for i in range(12):
        theta = i * math.tau / 12
        p.oval("Shield edge inlay", (center_x + .125 * math.cos(theta), -.21,
                                     center_z + .125 * math.sin(theta)), (.007, .005, .008), "Brass")
    return p


def knight():
    p = Piece("Knight")
    p.plinth(.35)
    p.loft("Horse breast and neck", [
        ((0, .069, .132), (.15, .15)), ((0, .061, .23), (.187, .209)),
        ((0, .034, .358), (.173, .216)), ((0, .019, .5), (.126, .181)),
        ((0, -.004, .645), (.105, .14)), ((0, -.053, .763), (.087, .101)),
        ((0, -.09, .839), (.07, .072)),
    ], "Side Body")
    p.loft("Long horse head", [
        ((0, .019, .775), (.088, .113)), ((0, -.048, .781), (.11, .125)),
        ((0, -.116, .734), (.104, .101)), ((0, -.183, .678), (.089, .076)),
        ((0, -.249, .63), (.074, .062)), ((0, -.31, .595), (.067, .055)),
        ((0, -.343, .589), (.051, .047)),
    ], "Side Body", (0, 0, 1))
    p.loft("Gently curved mane", [
        ((0, .188, .24), (.085, .046)), ((0, .236, .369), (.104, .072)),
        ((0, .202, .511), (.094, .067)), ((0, .115, .677), (.071, .058)),
        ((0, .043, .785), (.055, .05)), ((0, -.034, .849), (.049, .045)),
        ((0, -.095, .834), (.043, .028)),
    ], "Side Shade")
    p.oval("Velvet muzzle", (0, -.326, .585), (.066, .048, .05), "Side Shade")
    p.tube("Fine noseband", [(-.075, -.294, .58), (-.071, -.298, .623), (-.048, -.3, .65),
                             (0, -.308, .66), (.048, -.3, .65), (.071, -.298, .623),
                             (.075, -.294, .58)], [.012] * 7, "Side Cloth")
    for side in (-1, 1):
        p.loft("Horse ear", [
            ((side * .051, -.044, .82), (.028, .031)),
            ((side * .064, -.046, .889), (.025, .021)),
            ((side * .069, -.037, .953), (.008, .011)),
            ((side * .063, -.029, .975), (.003, .005)),
        ], "Side Body")
        p.oval("Ear cup", (side * .067, -.059, .905), (.013, .008, .042), "Side Shade", side * .15)
        p.oval("Brow ridge", (side * .095, -.12, .782), (.022, .043, .026), "Side Body")
        p.oval("Horse eye", (side * .106, -.136, .775), (.009, .02, .011), "Ink")
        p.oval("Nostril", (side * .056, -.332, .606), (.009, .02, .01), "Ink")
        p.tube("Leather cheek strap", [(side * .07, -.286, .597), (side * .087, -.2, .638),
                                       (side * .114, -.119, .698), (side * .091, -.045, .794)],
               [.011, .011, .013, .013], "Side Cloth")
        p.oval("Bit ring", (side * .075, -.284, .584), (.011, .023, .023), "Brass")
        p.tube("Draped rein", [(side * .079, -.276, .574), (side * .144, -.189, .5),
                               (side * .181, -.065, .435), (side * .139, .087, .411)],
               [.008, .01, .01, .012], "Side Shade")
    p.tube("Browband", [(-.096, -.092, .795), (-.057, -.123, .824), (0, -.134, .83),
                        (.057, -.123, .824), (.096, -.092, .795)], [.012] * 5, "Brass")
    return p


def court_robe(p, height, hem, waist, shoulders):
    p.taper("Robe hem", (0, 0, .135), (0, 0, .173), hem, hem - .008, "Side Cloth", 32)
    p.taper("Embroidered hem", (0, 0, .172), (0, 0, .192), hem - .008, hem - .014, "Brass", 32)
    p.taper("Flared robe", (0, 0, .192), (0, 0, height * .55), hem - .014, waist, "Side Body", 32)
    p.oval("Fitted jacket", (0, 0, height * .652), (shoulders, waist * .91, height * .15), "Side Body")
    p.taper("Waistband", (0, 0, height * .502), (0, 0, height * .557),
            waist + .017, waist + .006, "Side Cloth")
    p.taper("Waist braid", (0, 0, height * .543), (0, 0, height * .557),
            waist + .013, waist + .008, "Brass")
    for side in (-1, 1):
        p.taper("Jacket sleeve", (side * shoulders * .77, 0, height * .726),
                (side * shoulders * 1.11, -.044, height * .569), .058, .047, "Side Body")
        p.oval("Carved hand", (side * shoulders * 1.1, -.063, height * .554),
               (.036, .039, .044), "Side Body")


def bishop():
    p = Piece("Bishop")
    p.plinth(.307)
    court_robe(p, .955, .169, .088, .133)
    armor(p, .621, .88)
    head(p, .792, .88)
    turban(p, .944, .87)
    p.tube("Cross-body sash", [(-.104, -.048, .704), (-.05, -.083, .669),
                             (.015, -.087, .63), (.071, -.067, .572)],
           [.024, .027, .026, .025], "Side Cloth")
    p.taper("Processional standard", (.103, -.077, .147), (.205, -.077, 1.1),
            .017, .013, "Brass")
    p.oval("Standard finial", (.206, -.077, 1.118), (.03, .028, .031), "Brass")
    for i, (x, z, length) in enumerate(((.108, 1.024, .19), (.047, .971, .305), (.112, .92, .176))):
        flag = p.block("Swallowtail fold", (x, -.079 + .013 * i, z), (length, .029, .065),
                       "Side Cloth", .012)
        flag.rotation_euler.y = .17
    p.tube("Pennant embroidery", [(-.105, -.076, .993), (.009, -.092, .992), (.098, -.098, 1.007),
                                   (.182, -.095, 1.043)], [.011] * 4, "Brass")
    return p


def queen():
    p = Piece("Queen")
    p.plinth(.33)
    carved_plinth(p, .333)
    for tier, (z, radius) in enumerate(((.139, .239), (.193, .223), (.228, .203))):
        p.taper("Layered lehenga hem", (0, 0, z), (0, 0, z + .033),
                radius, radius - .021, "Side Cloth" if tier != 1 else "Side Shade", 32)
        p.taper("Woven skirt border", (0, 0, z + .032), (0, 0, z + .041),
                radius - .017, radius - .023, "Brass", 32)
    p.loft("Pleated full skirt", [
        ((0, 0, .216), (.220, .194)), ((0, 0, .265), (.198, .182)),
        ((0, 0, .371), (.157, .149)), ((0, 0, .486), (.118, .109)),
        ((0, 0, .593), (.083, .078)),
    ], "Side Body")
    for i in range(12):
        angle = i * math.tau / 12
        scale_x, scale_y = math.cos(angle), math.sin(angle)
        p.tube("Woven skirt panel", [(scale_x * .204, scale_y * .188, .24),
                                      (scale_x * .167, scale_y * .164, .345),
                                      (scale_x * .114, scale_y * .107, .499),
                                      (scale_x * .088, scale_y * .085, .575)],
               [.013, .014, .011, .007], "Side Shade")
    p.oval("Fitted choli", (0, -.005, .7), (.13, .092, .145), "Side Cloth")
    p.taper("Jeweled waist band", (0, 0, .566), (0, 0, .592), .102, .103, "Brass")
    p.loft("Long folded veil", [
        ((0, .135, .452), (.143, .039)), ((0, .113, .651), (.189, .071)),
        ((0, .051, .825), (.164, .126)), ((0, .02, .969), (.129, .118)),
        ((0, .009, 1.041), (.086, .093)),
    ], "Side Cloth")
    p.oval("Carved face", (0, -.081, .944), (.069, .053, .094), "Face")
    p.oval("Face profile", (0, -.126, .948), (.016, .017, .022), "Face")
    p.oval("Bindi", (0, -.132, .99), (.012, .006, .012), "Brass")
    for side in (-1, 1):
        p.oval("Eye", (side * .029, -.127, .962), (.01, .006, .006), "Ink")
        p.oval("Bell earring", (side * .084, -.084, .908), (.021, .016, .031), "Brass")
        p.taper("Draped sleeve", (side * .087, -.006, .754), (side * .154, -.037, .632),
                .051, .037, "Side Body")
        p.oval("Carved hand", (side * .145, -.057, .608), (.034, .037, .053), "Face")
        p.tube("Gilt veil edging", [(0, -.072, 1.043), (side * .079, -.085, 1.023),
                                  (side * .122, -.07, .965), (side * .148, -.02, .828),
                                  (side * .169, .067, .677), (side * .148, .137, .473)],
               [.013, .014, .013, .015, .016, .013], "Brass")
        p.tube("Pearl necklace", [(side * .079, -.079, .841), (side * .064, -.104, .808),
                                  (side * .035, -.107, .778), (0, -.103, .771)],
               [.009, .01, .011, .012], "Bone")
    for i in (-1, 0, 1):
        front_ornament(p, i*.057, .177, .55, .055, 1)
        front_ornament(p, i*.049, .146, .685, .054, 1)
    p.oval("Lotus pendant", (0, -.109, .755), (.028, .015, .031), "Brass")
    p.taper("Open lotus tiara band", (0, 0, 1.029), (0, 0, 1.069), .105, .125, "Brass")
    for i in range(8):
        theta = i * math.tau / 8
        height = 1.172 if i % 2 == 0 else 1.145
        p.loft("Pointed lotus tiara petal", [
            ((.093 * math.cos(theta), .093 * math.sin(theta), 1.057), (.025, .023)),
            ((.123 * math.cos(theta), .123 * math.sin(theta), 1.117), (.033, .029)),
            ((.146 * math.cos(theta), .146 * math.sin(theta), height), (.004, .006)),
        ], "Brass")
        p.oval("Lotus enamel stone", (.123 * math.cos(theta), .123 * math.sin(theta), 1.114),
               (.019, .018, .02), "Side Cloth")
    p.oval("Pearl finial", (0, 0, 1.142), (.044, .045, .048), "Bone")
    return p


def king():
    p = Piece("King")
    p.plinth(.365)
    carved_plinth(p, .367)
    for side in (-1,1):
        p.oval("High royal boot", (side*.082,-.03,.184), (.059,.107,.046), "Side Shade")
        p.taper("Decoratively chased greave", (side*.08,-.016,.165),(side*.078,.003,.378),
                .052,.06,"Side Body")
        p.tube("Boot piping", [(side*.084,-.09,.198),(side*.09,-.062,.285),(side*.087,-.063,.365)],
               [.006,.008,.006],"Antique Gold")
    p.loft("Tailored flared royal coat", [
        ((0,.009,.238),(.186,.143)),((0,.013,.275),(.19,.142)),
        ((0,.01,.403),(.155,.121)),((0,.003,.551),(.108,.098)),
        ((0,.009,.713),(.153,.105)),((0,.012,.819),(.176,.116)),
        ((0,.009,.892),(.107,.077)),
    ], "Side Body")
    p.loft("Heavy embroidered cloak", [
        ((0,.15,.208),(.207,.054)),((0,.156,.271),(.207,.06)),
        ((0,.151,.412),(.184,.064)),((0,.139,.591),(.156,.076)),
        ((0,.104,.75),(.183,.11)),((0,.077,.833),(.194,.112)),
        ((0,.039,.894),(.11,.087)),
    ], "Brocade")
    p.taper("Royal waist belt", (0,.002,.533),(0,.002,.566), .114,.114,"Side Shade", 24)
    p.taper("Royal belt embossed edge", (0,.002,.555),(0,.002,.568),.118,.119,"Antique Gold", 24)
    for facing in (-1,1):
        for col in (-1,0,1):
            for row in range(3):
                x=.075*col
                y=(.104 if facing<0 else .204) + (.012 if row==0 else 0)
                front_ornament(p, x, facing*y, .318+row*.077, .05, facing)
        for side in (-1,1):
            y=facing*.116 if facing<0 else .203
            p.tube("Royal robe trailing border", [(side*.177,y,.25),(side*.151,y,.399),
                                                 (side*.101,y,.556),(side*.141,y*.85,.727)],
                   [.012,.01,.009,.013], "Antique Gold")
    for side in (-1,1):
        p.loft("Rounded shoulder defense", [
            ((side*.14,.01,.722),(.05,.085)),((side*.163,.017,.775),(.06,.102)),
            ((side*.141,.015,.827),(.062,.098)),((side*.107,.014,.847),(.039,.071)),
        ], "Side Shade")
        for z in (.753,.786,.816):
            p.tube("Inlaid shoulder ribs", [(side*.109,-.08,z+.009),(side*.168,-.055,z),
                                           (side*.2,.011,z-.013),(side*.177,.093,z+.005)],
                   [.008,.009,.01,.007], "Antique Gold")
        hand_y=-.139
        p.tube("Bent royal sleeve", [(side*.134,-.001,.778),(side*.165,-.039,.673),
                                    (side*.137,-.119,.616),(side*.059,hand_y,.646)],
               [.052,.05,.04,.034], "Side Body")
        p.tube("Metal embroidered cuff", [(side*.088,-.133,.632),(side*.059,hand_y,.646)],
               [.042,.036], "Antique Gold")
        p.oval("Folded regal hand", (side*.035,hand_y-.021,.653+side*.017), (.052,.045,.033), "Face")
        p.tube("Pearled collar strand", [(side*.104,-.077,.873),(side*.077,-.112,.824),
                                        (side*.043,-.123,.789),(0,-.123,.773)],
               [.008,.01,.009,.01], "Antique Gold")
        front_ornament(p, side*.057, -.115, .745, .059, -1)
    p.oval("Royal necklace medallion", (0,-.133,.78), (.035,.012,.046), "Antique Gold")
    p.oval("Necklace inset stone", (0,-.145,.781), (.018,.01,.023), "Side Cloth")
    p.loft("Ceremonial sheathed sword", [
        ((0,-.194,.182),(.012,.01)),((-.012,-.194,.239),(.031,.016)),
        ((-.017,-.192,.37),(.035,.02)),((-.007,-.184,.519),(.027,.018)),
        ((0,-.179,.60),(.028,.017)),
    ], "Side Shade")
    p.tube("Gold sheath edge", [(-.006,-.201,.193),(-.032,-.208,.29),(-.034,-.209,.415),
                              (-.022,-.199,.541),(-.02,-.198,.593)],
           [.008,.008,.008,.008,.011], "Antique Gold")
    p.tube("Ceremonial cross guard", [(-.066,-.185,.609),(0,-.193,.599),(.066,-.185,.616)],
           [.013,.017,.013], "Antique Gold")
    p.taper("Ceremonial hilt", (0,-.187,.607),(0,-.181,.725),.021,.018,"Antique Gold", 16)
    p.oval("Hilt pommel", (0,-.181,.731), (.026,.022,.022), "Brass")

    p.loft("Maharaja neck and upright head", [
        ((0,.001,.853),(.054,.054)),((0,-.002,.908),(.056,.057)),
        ((0,-.029,.947),(.062,.066)),((0,-.025,.987),(.077,.074)),
        ((0,-.014,1.033),(.081,.076)),((0,.001,1.078),(.066,.066)),
        ((0,.005,1.105),(.048,.051)),
    ], "Face")
    p.loft("Subtle royal nose bridge", [
        ((0,-.096,.993),(.016,.014)),((0,-.105,1.001),(.017,.015)),
        ((0,-.095,1.022),(.011,.016)),((0,-.087,1.038),(.009,.012)),
    ], "Face")
    for side in (-1,1):
        p.oval("Royal ear", (side*.078,-.014,.992), (.017,.027,.036), "Face")
        p.oval("Small gold ear ring", (side*.084,-.026,.969), (.014,.013,.019), "Antique Gold")
        p.oval("Carved royal brow", (side*.036,-.083,1.027), (.021,.01,.006), "Side Shade", side*.13)
        p.oval("Royal eye", (side*.036,-.097,1.013), (.012,.007,.005), "Ink")
        p.tube("Curled carved moustache", [(0,-.106,.983),(side*.026,-.103,.977),
                                           (side*.046,-.093,.981),(side*.056,-.086,.994)],
               [.008,.012,.009,.003],"Ink")
    p.oval("Wrapped sculpted turban", (0,.009,1.119), (.13,.115,.108), "Brocade", -.32)
    for row in range(7):
        points=[]
        for step in range(23):
            theta=step*math.tau/22
            s=1-abs(row-3)*.028
            points.append((.124*s*math.cos(theta),.006+.108*s*math.sin(theta),
                            1.071+row*.019+.027*math.cos(theta)+.018*math.sin(theta)))
        p.tube("Raised diagonal turban fold", points, [.007]*len(points),
               "Antique Gold" if row%3==0 else "Side Cloth")
    p.oval("Rear gathered turban cloth", (0,.108,1.102), (.066,.061,.057), "Brocade", .2)
    p.oval("Gold sarpech mount", (.034,-.111,1.157), (.038,.026,.072), "Antique Gold", -.23)
    p.oval("Sarpech centerpiece", (.031,-.133,1.152), (.02,.009,.033), "Side Cloth", -.19)
    p.loft("Royal upright jeweled plume", [
        ((.042,-.108,1.164),(.022,.014)),((.061,-.095,1.214),(.039,.019)),
        ((.076,-.072,1.277),(.028,.018)),((.073,-.051,1.33),(.02,.011)),
        ((.066,-.047,1.373),(.004,.006)),
    ], "Antique Gold")
    p.tube("Plume inset line", [(.034,-.131,1.173),(.056,-.114,1.221),
                                (.071,-.089,1.282),(.069,-.063,1.341)],
           [.009,.008,.006,.004], "Brocade")
    p.oval("Royal finial jewel", (.066,-.05,1.37), (.018,.017,.026), "Antique Gold")
    p.oval("Rear sun ornament", (0,.231,.722), (.061,.011,.062), "Antique Gold")
    p.oval("Rear sun dark stone", (0,.242,.722), (.038,.009,.039), "Side Shade")
    return p


def front_ornament(p,x,y,z,height,facing):
    p.tube("Raised floral brocade stem", [(x-.013,y,z),(x,y+facing*.006,z+height*.5),
                                          (x+.01,y,z+height)],
           [.003,.004,.003],"Antique Gold")
    for side in (-1,1):
        p.oval("Raised floral brocade leaf", (x+side*.015,y,z+height*(.57+side*.15)),
               (.018,.006,.008),"Antique Gold", side*.43)


def camel():
    p = Piece("Camel")
    hide, shade = "Camel Hide", "Camel Shade"
    p.loft("Ribcage and haunches", [
        ((0, -.365, .836), (.102, .177)), ((0, -.26, .887), (.187, .268)),
        ((0, -.104, .927), (.244, .279)), ((0, .105, .945), (.247, .303)),
        ((0, .264, .905), (.214, .274)), ((0, .405, .867), (.166, .22)),
        ((0, .502, .835), (.081, .142)),
    ], hide, (0, 0, 1))
    p.oval("Swept single hump", (0, .114, 1.125), (.19, .276, .205), hide)
    for side in (-1, 1):
        for rear in (False, True):
            x = side * (.168 if rear else .15)
            y = (.35 if rear else -.268) + .037 * side
            bend = y - .137 if rear else y + .035
            fetlock = y + .018 if rear else y - .025
            p.loft("Long camel leg", [
                ((x, fetlock, .045), (.028, .043)),
                ((x, fetlock, .112), (.025, .032)),
                ((x * 1.05, bend, .39 if rear else .411), (.045, .057)),
                ((x * 1.09, y + .077, .586), (.052, .069)),
                ((x, y, .744), (.081, .11)),
                ((x * .92, y - .025, .914), (.092, .13)),
            ], hide)
            p.oval("Split padded foot", (x, fetlock - .017, .029), (.047, .062, .034), shade)
    p.loft("Sweeping camel neck", [
        ((0, -.236, .683), (.145, .142)), ((0, -.291, .804), (.137, .202)),
        ((0, -.415, .93), (.12, .163)), ((0, -.552, 1.055), (.094, .123)),
        ((0, -.608, 1.19), (.07, .093)), ((0, -.588, 1.345), (.064, .078)),
        ((0, -.601, 1.455), (.059, .071)),
    ], hide)
    p.loft("Camel face and jaw", [
        ((0, -.542, 1.445), (.05, .059)), ((0, -.62, 1.447), (.083, .076)),
        ((0, -.698, 1.416), (.072, .055)), ((0, -.773, 1.383), (.052, .037)),
        ((0, -.825, 1.377), (.059, .034)), ((0, -.842, 1.382), (.048, .029)),
    ], hide, (0, 0, 1))
    p.oval("Quiet muzzle", (0, -.816, 1.369), (.06, .042, .027), shade)
    for side in (-1, 1):
        ear = p.oval("Small camel ear", (side * .071, -.558, 1.494), (.019, .027, .045), hide)
        ear.rotation_euler.y = side * .72
        p.oval("Camel eye", (side * .075, -.672, 1.463), (.008, .016, .009), "Ink")
        p.oval("Camel nostril", (side * .049, -.827, 1.386), (.008, .01, .005), "Ink")
        p.loft("Draped travel blanket", [
            ((side * .23, .113, .929), (.025, .182)),
            ((side * .233, .11, .986), (.028, .196)),
            ((side * .188, .105, 1.11), (.065, .198)),
            ((side * .132, .11, 1.216), (.069, .186)),
            ((side * .066, .12, 1.289), (.068, .172)),
        ], "Side Cloth")
        p.tube("Woven blanket hem", [(side * .237, -.06, .949), (side * .252, .071, .935),
                                     (side * .25, .199, .937), (side * .229, .281, .96)],
               [.014, .015, .015, .013], "Camel Trim")
    p.oval("Tied leather bedroll", (0, .162, 1.313), (.147, .113, .066), shade)
    p.tube("Hanging camel tail", [(0, .467, .91), (0, .549, .721), (.023, .555, .61),
                                  (.049, .521, .49)], [.03, .024, .017, .014], shade)
    p.oval("Tail tuft", (.05, .519, .48), (.02, .033, .056), shade, -.28)
    return p


def fighter():
    p = Piece("Fighter")
    p.oval("Rear boot", (-.093, .107, .028), (.057, .097, .032), "Side Shade")
    p.oval("Lead boot", (.104, -.115, .028), (.058, .11, .033), "Side Shade")
    for x, y in ((-.093, .107), (.104, -.115)):
        p.taper("Trouser leg", (x, y, .047), (x * .54, .017, .336), .046, .064, "Side Body")
    p.taper("Belted tunic", (0, .011, .303), (0, 0, .45), .125, .106, "Side Cloth")
    armor(p, .494, .96, -.015)
    p.oval("Mail skirt", (0, .012, .319), (.126, .095, .099), "Mail")
    for side in (-1, 1):
        for panel in range(3):
            plate = p.block("Articulated skirt plate", (side * (.039 + panel * .025), -.074, .312),
                            (.032, .031, .124 - panel * .011), "Plate", .006)
            plate.rotation_euler.y = side * -.13
        p.taper("Gilt forearm guard", (side * .15, -.104, .527), (side * .174, -.149, .635),
                .043, .032, "Brass")
    p.taper("Belt", (0, .007, .392), (0, .002, .425), .117, .113, "Side Shade")
    head(p, .615, .87)
    p.oval("Mail neck curtain", (0, .024, .619), (.107, .076, .078), "Mail")
    p.loft("Pointed gilded helmet", [
        ((0, -.006, .666), (.102, .094)), ((0, -.006, .688), (.104, .096)),
        ((0, -.005, .751), (.082, .073)), ((0, 0, .795), (.038, .044)),
        ((0, -.003, .827), (.004, .008)),
    ], "Plate")
    p.taper("Helmet reinforcing band", (0, -.007, .666), (0, -.007, .686), .103, .107, "Brass")
    p.block("Gilt brow and nasal guard", (0, -.094, .648), (.026, .017, .104), "Brass", .006)
    p.tube("Guard arm", [(-.1, -.032, .508), (-.155, -.103, .493), (-.125, -.204, .55)],
           [.055, .045, .033], "Side Cloth")
    p.tube("Raised sleeve", [(.102, -.023, .508), (.161, -.073, .555), (.186, -.154, .68)],
           [.054, .045, .035], "Side Cloth")
    p.oval("Raised hand", (.185, -.158, .676), (.039, .037, .044), "Side Body")
    p.oval("Dark round dhal", (-.131, -.206, .521), (.107, .04, .107), "Side Shade")
    for x in (-.162, -.1):
        for z in (.49, .552):
            p.oval("Dhal riveted boss", (x, -.24, z), (.014, .011, .014), "Brass")
    p.tube("Curved talwar silhouette", [
        (.179, -.154, .681), (.152, -.219, .767), (.108, -.284, .833),
        (.048, -.35, .875), (-.033, -.398, .884),
    ], [.014, .019, .017, .012, .002], "Plate")
    p.tube("Sword hilt silhouette", [(.146, -.164, .708), (.178, -.175, .7), (.215, -.18, .693)],
           [.011, .016, .01], "Brass")
    return p


def build(names):
    cursor = bpy.context.scene.cursor.location.copy()
    active = bpy.context.view_layer.objects.active
    active_name = active.name if active else ""
    selected_names = [obj.name for obj in bpy.context.selected_objects]
    try:
        for name in names:
            globals()[name]().export(DISPLAY_X[name])
    finally:
        bpy.context.scene.cursor.location = cursor
        bpy.ops.object.select_all(action="DESELECT")
        for name in selected_names:
            obj = bpy.context.view_layer.objects.get(name)
            if obj:
                obj.select_set(True)
        bpy.context.view_layer.objects.active = bpy.context.view_layer.objects.get(active_name)


DISPLAY_X = {"rook": -2.5, "knight": -1.5, "bishop": -.5, "queen": .5, "king": 1.5, "pawn": 2.5, "camel": 4.1, "fighter": 5.5}


if __name__ == "__main__":
    build(DISPLAY_X)
