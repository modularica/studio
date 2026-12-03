class_name MB
extends RefCounted
## A tiny mesh builder: triangles with flat normals, vertex colours and
## UVs (in metres), written straight into packed arrays (faster than
## SurfaceTool from GDScript). Faces are wound so their front side looks
## along the normal you give.

var v := PackedVector3Array()
var nr := PackedVector3Array()
var c := PackedColorArray()
var uv := PackedVector2Array()


func tri(a: Vector3, b: Vector3, d: Vector3, n: Vector3, col: Color, ua := Vector2.ZERO, ub := Vector2.ZERO, ud := Vector2.ZERO) -> void:
	# Godot's front faces are clockwise seen from the front
	if (d - a).cross(b - a).dot(n) < 0.0:
		var t := b
		b = d
		d = t
		var tu := ub
		ub = ud
		ud = tu
	v.append(a)
	v.append(b)
	v.append(d)
	nr.append(n)
	nr.append(n)
	nr.append(n)
	c.append(col)
	c.append(col)
	c.append(col)
	uv.append(ua)
	uv.append(ub)
	uv.append(ud)


func quad(a: Vector3, b: Vector3, d: Vector3, e: Vector3, n: Vector3, col: Color, uvs: Array = []) -> void:
	if uvs.is_empty():
		tri(a, b, d, n, col)
		tri(a, d, e, n, col)
	else:
		tri(a, b, d, n, col, uvs[0], uvs[1], uvs[2])
		tri(a, d, e, n, col, uvs[0], uvs[2], uvs[3])


## Quad with its normal worked out from the corners (a, b, d, e in order).
func face(a: Vector3, b: Vector3, d: Vector3, e: Vector3, col: Color, outward := Vector3.ZERO) -> void:
	var n := (b - a).cross(e - a)
	if n.length_squared() < 1e-10:
		n = (d - b).cross(e - b)
	n = n.normalized()
	if outward != Vector3.ZERO and n.dot(outward) < 0.0:
		n = -n
	quad(a, b, d, e, n, col)


## Eight-corner block: bottom (x-z-, x+z-, x+z+, x-z+) then top in the same order.
func block(p: Array, col: Color, top_col := Color(0, 0, 0, 0), skip_bottom := true) -> void:
	var tc := col if top_col.a == 0.0 else top_col
	var centre := Vector3.ZERO
	for q: Vector3 in p:
		centre += q
	centre /= 8.0
	var f := func(i0: int, i1: int, i2: int, i3: int, cc: Color) -> void:
		var a: Vector3 = p[i0]
		var b: Vector3 = p[i1]
		var d: Vector3 = p[i2]
		var e: Vector3 = p[i3]
		var mid := (a + b + d + e) * 0.25
		face(a, b, d, e, cc, mid - centre)
	f.call(4, 5, 6, 7, tc)
	if not skip_bottom:
		f.call(0, 1, 2, 3, col.darkened(0.3))
	f.call(0, 1, 5, 4, col)
	f.call(1, 2, 6, 5, col)
	f.call(2, 3, 7, 6, col)
	f.call(3, 0, 4, 7, col)


## Axis-aligned box from lo to hi.
func box(lo: Vector3, hi: Vector3, col: Color, top_col := Color(0, 0, 0, 0)) -> void:
	block([Vector3(lo.x, lo.y, lo.z), Vector3(hi.x, lo.y, lo.z), Vector3(hi.x, lo.y, hi.z), Vector3(lo.x, lo.y, hi.z),
		Vector3(lo.x, hi.y, lo.z), Vector3(hi.x, hi.y, lo.z), Vector3(hi.x, hi.y, hi.z), Vector3(lo.x, hi.y, hi.z)], col, top_col)


## Cylinder along the local axis `ax` (unit), centre c, radius r, length w.
func cylinder(cen: Vector3, ax: Vector3, r: float, w: float, seg: int, col: Color, cap_col := Color(0, 0, 0, 0), caps := true) -> void:
	var u := ax.cross(Vector3.UP)
	if u.length_squared() < 0.01:
		u = ax.cross(Vector3.RIGHT)
	u = u.normalized()
	var vv := ax.cross(u).normalized()
	var a0 := cen - ax * w * 0.5
	var a1 := cen + ax * w * 0.5
	var cc := col if cap_col.a == 0.0 else cap_col
	for k in seg:
		var t0 := TAU * k / seg
		var t1 := TAU * (k + 1) / seg
		var d0 := u * cos(t0) + vv * sin(t0)
		var d1 := u * cos(t1) + vv * sin(t1)
		var nn := (d0 + d1).normalized()
		quad(a0 + d0 * r, a1 + d0 * r, a1 + d1 * r, a0 + d1 * r, nn, col)
		if caps:
			tri(a1, a1 + d0 * r, a1 + d1 * r, ax, cc)
			tri(a0, a0 + d1 * r, a0 + d0 * r, -ax, cc)


## Low sphere (two stacked cones of rings), for helmets and tree crowns.
func blob(cen: Vector3, r: Vector3, seg: int, rings: int, col: Color, col2 := Color(0, 0, 0, 0)) -> void:
	for j in rings:
		var p0 := PI * j / rings - PI * 0.5
		var p1 := PI * (j + 1) / rings - PI * 0.5
		var cj := col if col2.a == 0.0 else col.lerp(col2, float(j) / float(rings))
		for k in seg:
			var t0 := TAU * k / seg
			var t1 := TAU * (k + 1) / seg
			var q := [Vector3(cos(t0) * cos(p0), sin(p0), sin(t0) * cos(p0)), Vector3(cos(t1) * cos(p0), sin(p0), sin(t1) * cos(p0)),
				Vector3(cos(t1) * cos(p1), sin(p1), sin(t1) * cos(p1)), Vector3(cos(t0) * cos(p1), sin(p1), sin(t0) * cos(p1))]
			var pts: Array = []
			var mid := Vector3.ZERO
			for e: Vector3 in q:
				var w := cen + Vector3(e.x * r.x, e.y * r.y, e.z * r.z)
				pts.append(w)
				mid += e
			face(pts[0], pts[1], pts[2], pts[3], cj, mid)


func mesh() -> ArrayMesh:
	var m := ArrayMesh.new()
	if v.is_empty():
		return m
	var arr := []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = v
	arr[Mesh.ARRAY_NORMAL] = nr
	arr[Mesh.ARRAY_COLOR] = c
	arr[Mesh.ARRAY_TEX_UV] = uv
	m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	return m


## The same triangles split into squares of `cell` metres (by their first
## corner), one mesh each, so the camera can skip what it does not see.
func split(cell := 160.0) -> Array:
	var buckets := {}
	var nt := v.size() / 3
	for t in nt:
		var a := v[t * 3]
		var key := Vector2i(floori(a.x / cell), floori(a.z / cell))
		var b: MB = buckets.get(key)
		if b == null:
			b = MB.new()
			buckets[key] = b
		for q in 3:
			var j := t * 3 + q
			b.v.append(v[j])
			b.nr.append(nr[j])
			b.c.append(c[j])
			b.uv.append(uv[j])
	return buckets.values()


func instance(mat: Material, shadows := false) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.mesh = mesh()
	mi.material_override = mat
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if shadows else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return mi
