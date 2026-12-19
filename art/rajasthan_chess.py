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

    def tube(self, label, points, radii, finish):
        # Ring planes follow the centerline, keeping the trunk and folds round.
        points = [Vector(path_point) for path_point in points]
        vertices = []
        sides = 10
        for index, (point, radius) in enumerate(zip(points, radii)):
            tangent = (points[min(index + 1, len(points) - 1)] - points[max(0, index - 1)]).normalized()
            u = tangent.cross(Vector((1, 0, 0))).normalized()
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
    p.plinth(.422)
    for side in (-1, 1):
        for y in (-.157, .163):
            x = side * .154
            p.taper("Column leg", (x, y, .139), (x * .94, y, .45), .071, .097, "Side Body")
            p.taper("Anklet", (x, y, .178), (x, y, .198), .074, .074, "Brass")
    p.oval("Elephant body", (0, .04, .473), (.244, .282, .201), "Side Body")
    p.oval("Elephant head", (0, -.207, .531), (.161, .142, .165), "Side Body")
    p.tube("Curled trunk", [(0, -.276, .501), (0, -.34, .462), (0, -.388, .391),
                            (0, -.414, .317), (0, -.414, .247), (0, -.383, .212),
                            (0, -.337, .216), (0, -.305, .241), (0, -.30, .271)],
           [.083, .076, .061, .052, .047, .044, .037, .031, .027], "Side Body")
    p.tube("Tail", [(0, .258, .47), (0, .313, .409), (.016, .324, .33), (.041, .315, .27)],
           [.031, .023, .02, .017], "Side Shade")
    for side in (-1, 1):
        p.oval("Elephant ear", (side * .156, -.191, .53), (.101, .045, .141), "Side Body", side * -.27)
        p.oval("Ear inset", (side * .17, -.225, .531), (.076, .027, .105), "Side Shade", side * -.27)
        p.oval("Eye", (side * .101, -.317, .564), (.023, .013, .014), "Ink")
        p.tube("Curved tusk", [(side * .087, -.288, .434), (side * .118, -.34, .4),
                                (side * .148, -.403, .385), (side * .163, -.46, .407)],
               [.039, .028, .018, .003], "Bone")
        p.tube("Tusk band", [(side * .108, -.321, .414), (side * .12, -.345, .398)],
               [.034, .03], "Brass")
        p.block("Hanging saddlecloth", (side * .202, .039, .551), (.116, .331, .206), "Side Cloth", .028)
        p.block("Saddlecloth border", (side * .245, .039, .46), (.035, .305, .027), "Brass")
        for y in (-.070, .034, .138):
            p.oval("Saddle bell", (side * .247, y, .435), (.024, .026, .033), "Brass")
    p.oval("Forehead cloth", (0, -.281, .655), (.075, .05, .045), "Side Cloth")
    p.oval("Forehead ornament", (0, -.321, .652), (.024, .016, .024), "Brass")
    p.block("Howdah platform", (0, .045, .683), (.452, .432, .095), "Side Shade", .019)
    p.block("Howdah molding", (0, .045, .719), (.464, .44, .031), "Brass")
    for side in (-1, 1):
        p.block("Howdah side rail", (side * .205, .045, .778), (.043, .397, .087), "Side Cloth")
        p.block("Howdah end rail", (0, .045 + side * .182, .778), (.395, .045, .087), "Side Cloth")
        for end in (-1, 1):
            p.block("Square howdah turret", (side * .201, .045 + end * .18, .815),
                    (.077, .077, .158), "Side Body")
            p.block("Turret cap", (side * .201, .045 + end * .18, .895), (.087, .087, .027), "Brass")
    return p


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
    p.plinth(.36)
    court_robe(p, 1.21, .217, .117, .184)
    p.loft("Heavy ceremonial overcoat", [
        ((0, .126, .183), (.182, .066)), ((0, .141, .405), (.177, .074)),
        ((0, .119, .59), (.153, .092)), ((0, .097, .731), (.181, .105)),
        ((0, .071, .829), (.187, .114)), ((0, .045, .909), (.116, .079)),
    ], "Side Cloth")
    for side in (-1, 1):
        p.loft("Brocade coat panels", [
            ((side * .116, -.079, .194), (.091, .05)), ((side * .11, -.084, .397), (.078, .055)),
            ((side * .079, -.106, .658), (.058, .048)), ((side * .117, -.068, .868), (.069, .057)),
        ], "Side Shade")
        p.tube("Embroidered robe edge", [(side * .055, -.117, .224), (side * .071, -.125, .455),
                                        (side * .039, -.158, .641), (side * .077, -.129, .813)],
               [.013, .014, .016, .017], "Brass")
        p.tube("Court necklace", [(side * .118, -.09, .887), (side * .073, -.137, .832),
                                 (side * .04, -.155, .804), (0, -.152, .794)],
               [.012, .012, .013, .015], "Bone")
    p.oval("Royal sun clasp", (0, -.165, .78), (.048, .023, .049), "Brass")
    p.oval("Royal sun enamel", (0, -.187, .78), (.022, .01, .022), "Side Cloth")
    head(p, .978, 1.04)
    p.oval("Tapered beard", (0, -.069, .913), (.061, .041, .051), "Ink")
    turban(p, 1.192, 1.02)
    p.taper("Royal turban diadem", (0, 0, 1.083), (0, 0, 1.12), .146, .142, "Brass")
    p.oval("Raised jeweled turban crest", (0, -.118, 1.194), (.061, .039, .091), "Brass", -.14)
    p.oval("Crest stone", (0, -.15, 1.196), (.034, .019, .047), "Side Cloth")
    p.loft("Swept royal aigrette", [
        ((0, -.101, 1.184), (.031, .018)), ((.025, -.084, 1.243), (.054, .022)),
        ((.053, -.065, 1.319), (.05, .023)), ((.089, -.045, 1.385), (.029, .018)),
        ((.122, -.022, 1.419), (.003, .009)),
    ], "Side Cloth")
    p.tube("Gilt aigrette spine", [(0, -.13, 1.183), (.022, -.111, 1.244), (.051, -.088, 1.319),
                                  (.089, -.062, 1.381), (.121, -.024, 1.414)],
           [.012, .012, .012, .009, .004], "Brass")
    p.oval("Rear sun motif", (0, .166, .755), (.078, .019, .078), "Brass")
    p.oval("Rear sun center", (0, .183, .755), (.053, .012, .054), "Side Shade")
    p.oval("Rear sun inlay", (0, .192, .755), (.026, .009, .028), "Brass")
    return p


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
