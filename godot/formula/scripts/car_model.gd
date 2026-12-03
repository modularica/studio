class_name CarModel
extends Node3D
## A low-poly formula car built from code: nose and monocoque, sidepods,
## engine cover with a fin, halo, front and rear wings, floor, suspension
## arms and four wheels that roll and steer. Nose along +x, right side +z,
## tyres touch y = 0. The body leans a little under braking and in corners.

const FRONT := Vector3(1.55, 0.0, 0.82)
const REAR := Vector3(-1.78, 0.0, 0.8)
const R_FRONT := 0.34
const R_REAR := 0.37
const TYRE_COLS := {"S": Color("e8453c"), "M": Color("f2c94c"), "H": Color("f2f2ee"), "I": Color("3fbf5a"), "W": Color("3d8ee8")}

static var _wheel_cache := {}
static var _body_mat: StandardMaterial3D
static var _wheel_mat: StandardMaterial3D

var body: MeshInstance3D
var wheels: Array = []      # [fl, fr, rl, rr] pivots
var tyre := ""
var _pitch := 0.0
var _roll := 0.0
var _bounce := 0.0
var _last_vf := 0.0


static func materials() -> Array:
	if _body_mat == null:
		_body_mat = StandardMaterial3D.new()
		_body_mat.vertex_color_use_as_albedo = true
		_body_mat.vertex_color_is_srgb = true
		_body_mat.roughness = 0.32
		_body_mat.metallic_specular = 0.7
		_body_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
		_wheel_mat = StandardMaterial3D.new()
		_wheel_mat.vertex_color_use_as_albedo = true
		_wheel_mat.vertex_color_is_srgb = true
		_wheel_mat.roughness = 0.75
	return [_body_mat, _wheel_mat]


func build(c1: Color, c2: Color, helmet: Color, tyre_kind := "M", shadows := true) -> void:
	var m := materials()
	var mb := MB.new()
	_body(mb, c1, c2, helmet)
	body = mb.instance(m[0], shadows)
	add_child(body)
	for k in 4:
		var front := k < 2
		var side := -1.0 if k % 2 == 0 else 1.0
		var pivot := Node3D.new()
		var base := FRONT if front else REAR
		var r := R_FRONT if front else R_REAR
		pivot.position = Vector3(base.x, r, base.z * side)
		body.add_child(pivot)
		var mi := MeshInstance3D.new()
		mi.material_override = m[1]
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if shadows else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		# the outer sidewall faces away from the car
		if side < 0.0:
			mi.rotation = Vector3(0, PI, 0)
		pivot.add_child(mi)
		wheels.append(pivot)
	set_tyre(tyre_kind)


func set_tyre(kind: String) -> void:
	if kind == tyre:
		return
	tyre = kind
	for k in 4:
		var mi: MeshInstance3D = wheels[k].get_child(0)
		mi.mesh = CarModel.wheel_mesh(k < 2, kind)


static func wheel_mesh(front: bool, kind: String) -> ArrayMesh:
	var key := "%s%s" % ["f" if front else "r", kind]
	if _wheel_cache.has(key):
		return _wheel_cache[key]
	var r := R_FRONT if front else R_REAR
	var w := 0.3 if front else 0.4
	var mb := MB.new()
	var rubber := Color("1b1c1f")
	var stripe: Color = TYRE_COLS.get(kind, Color.WHITE)
	var seg := 16
	var ax := Vector3(0, 0, 1)
	for q in seg:
		var t0 := TAU * q / seg
		var t1 := TAU * (q + 1) / seg
		var d0 := Vector3(cos(t0), sin(t0), 0)
		var d1 := Vector3(cos(t1), sin(t1), 0)
		var nn := (d0 + d1).normalized()
		# tread with rounded shoulders
		var zi := w * 0.5 - 0.04
		mb.quad(d0 * r + ax * -zi, d1 * r + ax * -zi, d1 * r + ax * zi, d0 * r + ax * zi, nn, rubber)
		for sgn: float in [-1.0, 1.0]:
			var a0 := d0 * r + ax * zi * sgn
			var a1 := d1 * r + ax * zi * sgn
			var b0 := d0 * (r - 0.04) + ax * (w * 0.5) * sgn
			var b1 := d1 * (r - 0.04) + ax * (w * 0.5) * sgn
			mb.quad(a0, a1, b1, b0, (nn + ax * sgn).normalized(), rubber)
			# sidewall rings: rubber, compound stripe, rubber, rim
			var rings := [[r - 0.04, r * 0.86, rubber], [r * 0.86, r * 0.78, stripe], [r * 0.78, r * 0.66, rubber]]
			for rg: Array in rings:
				var ro: float = rg[0]
				var ri: float = rg[1]
				var zz := w * 0.5 * sgn
				mb.quad(d0 * ro + ax * zz, d1 * ro + ax * zz, d1 * ri + ax * zz, d0 * ri + ax * zz, ax * sgn, rg[2])
			# rim: spokes light and dark so you can see it turn
			var rim := Color("8d939c") if q % 4 < 2 else Color("3b3f46")
			var zr := (w * 0.5 - 0.05) * sgn
			mb.quad(d0 * r * 0.66 + ax * zr, d1 * r * 0.66 + ax * zr, d1 * r * 0.2 + ax * zr, d0 * r * 0.2 + ax * zr, ax * sgn, rim)
			mb.tri(d0 * r * 0.2 + ax * zr, d1 * r * 0.2 + ax * zr, ax * zr, ax * sgn, Color("2a2d33"))
			# step down from the tyre to the rim
			mb.quad(d0 * r * 0.66 + ax * (w * 0.5 * sgn), d1 * r * 0.66 + ax * (w * 0.5 * sgn), d1 * r * 0.66 + ax * zr, d0 * r * 0.66 + ax * zr, -nn, rubber)
	var mesh := mb.mesh()
	_wheel_cache[key] = mesh
	return mesh


## One cross-section ring of a lofted body part.
func _ring(x: float, y0: float, y1: float, wb: float, wm: float, wt: float) -> Array:
	var ym := lerpf(y0, y1, 0.55)
	return [Vector3(x, y0, -wb), Vector3(x, ym, -wm), Vector3(x, y1, -wt), Vector3(x, y1, wt), Vector3(x, ym, wm), Vector3(x, y0, wb)]


## A body part through a list of sections [x, y0, y1, wb, wm, wt].
## cols: [side, upper side, top]; the top can have a centre stripe.
func _loft(mb: MB, secs: Array, cols: Array, stripe := Color(0, 0, 0, 0), stripe_w := 0.0, cap0 := Color(0, 0, 0, 0), cap1 := Color(0, 0, 0, 0)) -> void:
	var rings: Array = []
	for sc: Array in secs:
		rings.append(_ring(sc[0], sc[1], sc[2], sc[3], sc[4], sc[5]))
	for k in rings.size() - 1:
		var a: Array = rings[k]
		var b: Array = rings[k + 1]
		var mid: Vector3 = (a[2] + a[3] + b[2] + b[3]) * 0.25 - Vector3(0, 1.0, 0)
		for e in 5:
			var col: Color = cols[0] if e == 0 or e == 4 else (cols[1] if e == 1 or e == 3 else cols[2])
			var p0: Vector3 = a[e]
			var p1: Vector3 = a[e + 1]
			var p2: Vector3 = b[e + 1]
			var p3: Vector3 = b[e]
			var centre := (p0 + p1 + p2 + p3) * 0.25
			var out := centre - Vector3(centre.x, mid.y, 0)
			if e == 2 and stripe.a > 0.0 and stripe_w > 0.0:
				# top: colour with a stripe down the middle
				var sw0 := minf(stripe_w, absf(p0.z) * 0.8)
				var sw1 := minf(stripe_w, absf(p3.z) * 0.8)
				var q0 := Vector3(p0.x, p0.y, -sw0)
				var q1 := Vector3(p0.x, p0.y, sw0)
				var q2 := Vector3(p3.x, p3.y, sw1)
				var q3 := Vector3(p3.x, p3.y, -sw1)
				mb.face(p0, q0, q3, p3, col, Vector3.UP)
				mb.face(q0, q1, q2, q3, stripe, Vector3.UP)
				mb.face(q1, p1, p2, q2, col, Vector3.UP)
			else:
				mb.face(p0, p1, p2, p3, col, out)
	for which in 2:
		var cc: Color = cap0 if which == 0 else cap1
		if cc.a == 0.0:
			continue
		var ia := 0 if which == 0 else rings.size() - 1
		var ib := 1 if which == 0 else rings.size() - 2
		var rg: Array = rings[ia]
		var other: Array = rings[ib]
		var n := Vector3(signf((rg[0] as Vector3).x - (other[0] as Vector3).x), 0, 0)
		var c := Vector3.ZERO
		for v: Vector3 in rg:
			c += v
		c /= 6.0
		for e in 6:
			mb.tri(c, rg[e], rg[(e + 1) % 6], n, cc)


func _beam(mb: MB, a: Vector3, b: Vector3, t: float, col: Color) -> void:
	var d := (b - a).normalized()
	var u := d.cross(Vector3.UP)
	if u.length_squared() < 0.01:
		u = d.cross(Vector3.RIGHT)
	u = u.normalized() * t
	var v := d.cross(u).normalized() * t
	mb.block([a - u - v, a + u - v, a + u + v, a - u + v, b - u - v, b + u - v, b + u + v, b - u + v], col, col, false)


func _box(mb: MB, lo: Vector3, hi: Vector3, col: Color, top := Color(0, 0, 0, 0)) -> void:
	mb.box(lo, hi, col, top)


func _body(mb: MB, c1: Color, c2: Color, helmet: Color) -> void:
	var carbon := Color("1d1f24")
	var side := c1.darkened(0.18)
	var upper := c1.darkened(0.06)
	# floor
	_box(mb, Vector3(-2.45, 0.05, -0.78), Vector3(1.15, 0.09, 0.78), carbon)
	_box(mb, Vector3(1.15, 0.05, -0.32), Vector3(2.0, 0.09, 0.32), carbon)
	# sidepods
	_loft(mb, [
		[0.62, 0.09, 0.40, 0.56, 0.64, 0.5],
		[0.25, 0.09, 0.46, 0.66, 0.72, 0.58],
		[-0.55, 0.09, 0.46, 0.66, 0.7, 0.55],
		[-1.35, 0.09, 0.37, 0.48, 0.5, 0.38],
		[-2.05, 0.1, 0.28, 0.3, 0.3, 0.2]], [side, upper, c1], Color(0, 0, 0, 0), 0.0, Color("0f1013"))
	# nose and monocoque
	_loft(mb, [
		[2.8, 0.12, 0.21, 0.06, 0.08, 0.05],
		[2.3, 0.12, 0.3, 0.12, 0.14, 0.09],
		[1.6, 0.11, 0.42, 0.18, 0.2, 0.14],
		[1.0, 0.1, 0.52, 0.24, 0.26, 0.19],
		[0.5, 0.09, 0.6, 0.3, 0.32, 0.24],
		[-0.4, 0.09, 0.62, 0.32, 0.34, 0.26]], [side, upper, c1], c2, 0.07, c2)
	# engine cover with the airbox
	_loft(mb, [
		[-0.22, 0.4, 0.96, 0.3, 0.22, 0.12],
		[-0.9, 0.35, 0.86, 0.32, 0.25, 0.12],
		[-1.6, 0.25, 0.63, 0.26, 0.18, 0.08],
		[-2.35, 0.2, 0.42, 0.12, 0.1, 0.05]], [side, upper, c1], c2, 0.04, Color("0f1013"))
	# fin
	mb.face(Vector3(-0.95, 0.85, 0), Vector3(-2.15, 0.5, 0), Vector3(-2.2, 0.92, 0), Vector3(-1.0, 1.0, 0), c1.darkened(0.1), Vector3(0, 0, 1))
	# cockpit opening, driver
	mb.face(Vector3(0.36, 0.635, -0.2), Vector3(0.36, 0.635, 0.2), Vector3(-0.38, 0.635, 0.21), Vector3(-0.38, 0.635, -0.21), Color("0d0e10"), Vector3.UP)
	mb.blob(Vector3(-0.05, 0.69, 0), Vector3(0.16, 0.15, 0.15), 8, 4, helmet)
	mb.face(Vector3(0.1, 0.72, -0.12), Vector3(0.1, 0.72, 0.12), Vector3(0.1, 0.66, 0.13), Vector3(0.1, 0.66, -0.13), Color("15161a"), Vector3(1, 0, 0))
	# halo
	var halo := Color("33363c")
	var pts := [Vector3(0.46, 0.6, 0), Vector3(0.38, 0.86, 0)]
	_beam(mb, pts[0], pts[1], 0.035, halo)
	for sg: float in [-1.0, 1.0]:
		var loop := [Vector3(0.38, 0.86, 0), Vector3(0.22, 0.87, 0.17 * sg), Vector3(-0.08, 0.85, 0.24 * sg), Vector3(-0.3, 0.77, 0.25 * sg), Vector3(-0.36, 0.62, 0.23 * sg)]
		for q in loop.size() - 1:
			_beam(mb, loop[q], loop[q + 1], 0.035, halo)
		# mirrors
		_beam(mb, Vector3(0.62, 0.58, 0.3 * sg), Vector3(0.62, 0.66, 0.44 * sg), 0.015, carbon)
		_box(mb, Vector3(0.56, 0.62, 0.42 * sg - 0.07), Vector3(0.66, 0.7, 0.42 * sg + 0.07), c1)
	# airbox intake
	mb.face(Vector3(-0.2, 0.8, -0.1), Vector3(-0.2, 0.8, 0.1), Vector3(-0.2, 0.93, 0.08), Vector3(-0.2, 0.93, -0.08), Color("0d0e10"), Vector3(1, 0, 0))
	# front wing
	_box(mb, Vector3(2.3, 0.05, -0.98), Vector3(2.7, 0.1, 0.98), c2, c2.lightened(0.08))
	_box(mb, Vector3(2.22, 0.12, -0.95), Vector3(2.46, 0.16, -0.24), c1)
	_box(mb, Vector3(2.22, 0.12, 0.24), Vector3(2.46, 0.16, 0.95), c1)
	for sg: float in [-1.0, 1.0]:
		_box(mb, Vector3(2.18, 0.05, sg * 0.99 - 0.025), Vector3(2.74, 0.3, sg * 0.99 + 0.025), c2.darkened(0.15))
	_box(mb, Vector3(2.35, 0.1, -0.05), Vector3(2.55, 0.15, 0.05), carbon)
	# rear wing and diffuser
	_box(mb, Vector3(-2.86, 0.78, -0.6), Vector3(-2.52, 0.86, 0.6), c2, c2.lightened(0.08))
	_box(mb, Vector3(-2.84, 0.9, -0.6), Vector3(-2.62, 0.96, 0.6), c1)
	for sg: float in [-1.0, 1.0]:
		_box(mb, Vector3(-2.92, 0.34, sg * 0.62 - 0.025), Vector3(-2.44, 1.0, sg * 0.62 + 0.025), c2.darkened(0.15))
	_box(mb, Vector3(-2.62, 0.34, -0.03), Vector3(-2.54, 0.8, 0.03), carbon)
	_box(mb, Vector3(-2.85, 0.05, -0.5), Vector3(-2.45, 0.24, 0.5), carbon)
	_box(mb, Vector3(-2.9, 0.38, -0.06), Vector3(-2.85, 0.5, 0.06), Color("c71f1f"))
	# suspension
	for sg: float in [-1.0, 1.0]:
		var fh := Vector3(FRONT.x, R_FRONT, FRONT.z * sg * 0.84)
		_beam(mb, Vector3(1.75, 0.42, 0.16 * sg), fh + Vector3(0.05, 0.08, 0), 0.022, carbon)
		_beam(mb, Vector3(1.25, 0.25, 0.2 * sg), fh + Vector3(-0.05, -0.04, 0), 0.022, carbon)
		var rh := Vector3(REAR.x, R_REAR, REAR.z * sg * 0.78)
		_beam(mb, Vector3(-1.45, 0.42, 0.3 * sg), rh + Vector3(0.05, 0.08, 0), 0.022, carbon)
		_beam(mb, Vector3(-2.1, 0.25, 0.22 * sg), rh + Vector3(-0.05, -0.05, 0), 0.022, carbon)


## Follow the car's physics state (ground plane x, y -> 3D x, z).
func sync(c: Car, delta: float) -> void:
	set_tyre(c.tyre)
	var acc := 0.0
	if delta > 0.0:
		acc = (c.vf - _last_vf) / delta
	_last_vf = c.vf
	var lat := c.vf * c.omega
	_pitch = lerpf(_pitch, clampf(-acc * 0.0012, -0.03, 0.025), 1.0 - exp(-delta * 6.0))
	_roll = lerpf(_roll, clampf(lat * 0.0016, -0.035, 0.035), 1.0 - exp(-delta * 6.0))
	if c.bump > 3.0:
		_bounce = minf(c.bump * 0.01, 0.12)
	_bounce = move_toward(_bounce, 0.0, delta * 0.6)
	var hill := atan(c.grade)
	position = Vector3(c.position.x, c.height + _bounce * 0.5, c.position.y)
	basis = Basis(Vector3.UP, -c.heading) * Basis(Vector3(0, 0, 1), hill + _pitch) * Basis(Vector3(1, 0, 0), _roll)
	for k in 4:
		var w: Node3D = wheels[k]
		var steer := -c.steer_angle if k < 2 else 0.0
		w.basis = Basis(Vector3.UP, steer) * Basis(Vector3(0, 0, 1), -c.wheel_spin * (R_REAR / (R_FRONT if k < 2 else R_REAR)))


## World position of a wheel (0 front left, 1 front right, 2 rear left, 3 rear right).
func wheel_point(k: int) -> Vector3:
	return (wheels[k] as Node3D).global_position
