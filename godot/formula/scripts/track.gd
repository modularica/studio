class_name Track
extends Node2D
## A circuit. Rebuilds the centreline from the control points with the same
## centripetal Catmull-Rom as art_src/make_tracks.py, then works out edges,
## kerbs, run-off, walls, the pit lane and the racing line, and draws it all.
##
## Track coordinates: `s` = metres from the start/finish line along the
## centreline, `d` = metres to the right of it (positive = right normal).

const STEP := 2.0
const HW := 6.5
const G := 9.81

# pit lane (s in metres from the line, d from the centre on the pit side)
const PIT_IN0 := -205.0
const PIT_IN1 := -140.0
const PIT_OUT0 := 125.0
const PIT_OUT1 := 190.0
const LIMIT0 := -128.0
const LIMIT1 := 112.0
const PIT_D := 13.0
const PIT_HW := 3.4
const PIT_WALL := 8.2
const GARAGE := 17.2
const PIT_SPEED := 22.0
const BOX0 := -104.0
const BOX_GAP := 25.0
const FAST_D := 11.7     # pit lane: lane cars drive in
const BOX_D := 14.9      # pit lane: where the cars stop

enum { ASPHALT, KERB, GRASS, GRAVEL, PIT }
const SURF := {
	ASPHALT: {"grip": 1.0, "drag": 0.0},
	KERB: {"grip": 0.93, "drag": 0.02},
	GRASS: {"grip": 0.55, "drag": 0.32},
	GRAVEL: {"grip": 0.45, "drag": 1.1},
	PIT: {"grip": 1.0, "drag": 0.0},
}

const THEMES := {
	"park": {"bg": "5d9b46", "bg2": "66a64e", "tree": "3d7a34", "tree2": "4a8a3c", "gravel": "d9c296", "runoff": "6aa64f", "run": 16.0, "trees": 520},
	"forest": {"bg": "4c8639", "bg2": "548f40", "tree": "2b5a2a", "tree2": "356a31", "gravel": "d4bd8e", "runoff": "5a9443", "run": 11.0, "trees": 1100},
	"desert": {"bg": "d6b37a", "bg2": "cdaa6f", "tree": "7d8c4f", "tree2": "93a05e", "gravel": "e6cc95", "runoff": "c8a66b", "run": 18.0, "trees": 160},
	"city": {"bg": "8f969c", "bg2": "868d94", "tree": "4f8a3d", "tree2": "5c9a47", "gravel": "d9c296", "runoff": "7d848b", "run": 3.6, "trees": 0},
	"coast": {"bg": "63a24a", "bg2": "6dad52", "tree": "3f7f3a", "tree2": "4e9246", "gravel": "e2cda0", "runoff": "6fab55", "run": 14.0, "trees": 380},
	"blossom": {"bg": "62a14b", "bg2": "6aab52", "tree": "f0a6c4", "tree2": "e58db2", "gravel": "dcc69c", "runoff": "6aa64f", "run": 14.0, "trees": 460},
}

const ASPHALT_COL := Color("3a3d43")
const LINE_COL := Color("f3f3f0")
const KERB_RED := Color("d43b36")
const KERB_WHITE := Color("f4f4f2")

var info: Dictionary
var theme: Dictionary
var n := 0
var length := 0.0
var pts := PackedVector2Array()
var tng := PackedVector2Array()
var nrm := PackedVector2Array()
var curv := PackedFloat32Array()
var line_off := PackedFloat32Array()   # racing line offset per sample
var line_pts := PackedVector2Array()
var line_k := PackedFloat32Array()      # racing line curvature per sample
var kerb_in := PackedByteArray()        # bit 1 = left (d<0), bit 2 = right
var gravel := PackedByteArray()         # same bits
var run_l := PackedFloat32Array()       # wall distance from the edge
var run_r := PackedFloat32Array()
var pit_side := 1
var bounds := Rect2()
var lights := 0          # start lights on (0-5), -1 = off/green
var team_cols: Array = []   # garage colours, index = box
var team_names: Array = []

var _v := PackedVector2Array()
var _c := PackedColorArray()
var _grid := {}


func build(data: Dictionary) -> void:
	info = data
	theme = THEMES.get(data.get("theme", "park"), THEMES["park"])
	_centreline(data.ctrl, float(data.start))
	_features()
	_racing_line(data.line)
	_draw_all()


## Geometry and racing line only (for lap time estimates; nothing drawn).
func build_light(data: Dictionary) -> void:
	info = data
	theme = THEMES.get(data.get("theme", "park"), THEMES["park"])
	_centreline(data.ctrl, float(data.start))
	_racing_line(data.line)


# --- geometry -----------------------------------------------------------------

func _centreline(ctrl: Array, start_m: float) -> void:
	var dense := PackedVector2Array()
	var m := ctrl.size()
	var sub := 48
	for i in m:
		var p0: Vector2 = ctrl[(i - 1 + m) % m]
		var p1: Vector2 = ctrl[i]
		var p2: Vector2 = ctrl[(i + 1) % m]
		var p3: Vector2 = ctrl[(i + 2) % m]
		var t0 := 0.0
		var t1 := t0 + sqrt(maxf(p0.distance_to(p1), 1e-6))
		var t2 := t1 + sqrt(maxf(p1.distance_to(p2), 1e-6))
		var t3 := t2 + sqrt(maxf(p2.distance_to(p3), 1e-6))
		for k in sub:
			var t := t1 + (t2 - t1) * float(k) / float(sub)
			var a1 := (t1 - t) / (t1 - t0) * p0 + (t - t0) / (t1 - t0) * p1
			var a2 := (t2 - t) / (t2 - t1) * p1 + (t - t1) / (t2 - t1) * p2
			var a3 := (t3 - t) / (t3 - t2) * p2 + (t - t2) / (t3 - t2) * p3
			var b1 := (t2 - t) / (t2 - t0) * a1 + (t - t0) / (t2 - t0) * a2
			var b2 := (t3 - t) / (t3 - t1) * a2 + (t - t1) / (t3 - t1) * a3
			dense.append((t2 - t) / (t2 - t1) * b1 + (t - t1) / (t2 - t1) * b2)
	# resample at a constant step
	var cum := PackedFloat32Array()
	cum.resize(dense.size() + 1)
	cum[0] = 0.0
	for i in dense.size():
		cum[i + 1] = cum[i] + dense[i].distance_to(dense[(i + 1) % dense.size()])
	var total := cum[dense.size()]
	n = int(total / STEP)
	length = n * STEP
	var raw := PackedVector2Array()
	raw.resize(n)
	var j := 0
	for i in n:
		var s := float(i) * total / float(n)
		while j < dense.size() - 1 and cum[j + 1] < s:
			j += 1
		var f := (s - cum[j]) / maxf(cum[j + 1] - cum[j], 1e-6)
		raw[i] = dense[j].lerp(dense[(j + 1) % dense.size()], f)
	# rotate so that sample 0 is the start/finish line
	var off := int(round(start_m / STEP)) % n
	pts.resize(n)
	for i in n:
		pts[i] = raw[(i + off) % n]
	tng.resize(n)
	nrm.resize(n)
	for i in n:
		var t := (pts[(i + 1) % n] - pts[(i - 1 + n) % n]).normalized()
		tng[i] = t
		nrm[i] = Vector2(-t.y, t.x)
	curv = _curvature(pts, 3)
	var mn := pts[0]
	var mx := pts[0]
	for p in pts:
		mn = mn.min(p)
		mx = mx.max(p)
	bounds = Rect2(mn, mx - mn)
	# pit lane on the side away from the middle of the circuit
	var centre := bounds.get_center()
	pit_side = 1 if (pts[0] - centre).dot(nrm[0]) > 0.0 else -1


func _curvature(p: PackedVector2Array, gap: int) -> PackedFloat32Array:
	var out := PackedFloat32Array()
	out.resize(p.size())
	var m := p.size()
	for i in m:
		var a := p[(i - gap + m) % m]
		var b := p[i]
		var c := p[(i + gap) % m]
		var ab := b - a
		var bc := c - b
		var cr := ab.x * bc.y - ab.y * bc.x
		out[i] = 2.0 * cr / maxf(ab.length() * bc.length() * (c - a).length(), 1e-9)
	return out


func _features() -> void:
	kerb_in.resize(n)
	gravel.resize(n)
	kerb_in.fill(0)
	gravel.fill(0)
	var base_run: float = theme.run
	var city: bool = info.get("theme", "") == "city"
	var rl := PackedFloat32Array()
	var rr := PackedFloat32Array()
	rl.resize(n)
	rr.resize(n)
	rl.fill(base_run)
	rr.fill(base_run)
	for i in n:
		var k := curv[i]
		var ak := absf(k)
		if ak > 1.0 / 170.0:
			# inside kerb around the apex, outside kerb a little later (exit)
			var inside := 2 if k > 0.0 else 1   # turning right: inside is the right side
			var outside := 1 if k > 0.0 else 2
			for o in range(-5, 6):
				kerb_in[(i + o + n) % n] |= inside
			for o in range(2, 16):
				kerb_in[(i + o) % n] |= outside
		if ak > 1.0 / 120.0 and not city:
			var outside := 1 if k > 0.0 else 2
			for o in range(-12, 26):
				var q := (i + o + n) % n
				gravel[q] |= outside
				if outside == 1:
					rl[q] = maxf(rl[q], base_run + 12.0)
				else:
					rr[q] = maxf(rr[q], base_run + 12.0)
		if ak > 1.0 / 120.0 and city:
			var outside := 1 if k > 0.0 else 2
			for o in range(-10, 20):
				var q := (i + o + n) % n
				if outside == 1:
					rl[q] = maxf(rl[q], base_run + 5.0)
				else:
					rr[q] = maxf(rr[q], base_run + 5.0)
	# smooth the run-off so walls do not zig-zag
	run_l = _smooth(rl, 12)
	run_r = _smooth(rr, 12)


func _smooth(a: PackedFloat32Array, r: int) -> PackedFloat32Array:
	var out := PackedFloat32Array()
	out.resize(n)
	for i in n:
		var acc := 0.0
		for o in range(-r, r + 1):
			acc += a[(i + o + n) % n]
		out[i] = acc / float(2 * r + 1)
	return out


func _racing_line(coarse: Array) -> void:
	var m := coarse.size()
	line_off.resize(n)
	line_pts.resize(n)
	for i in n:
		var f := float(i) / float(n) * float(m)
		var k := int(f)
		var a: float = coarse[k % m]
		var b: float = coarse[(k + 1) % m]
		line_off[i] = lerpf(a, b, f - float(k))
		line_pts[i] = pts[i] + nrm[i] * line_off[i]
	line_k = _curvature(line_pts, 4)


# --- queries ------------------------------------------------------------------

func wrap_i(i: int) -> int:
	return ((i % n) + n) % n


func idx_at(s: float) -> int:
	return wrap_i(int(floor(s / STEP)))


## Signed s in (-length/2, length/2], useful around the start line.
func s_signed(s: float) -> float:
	var x := fposmod(s, length)
	return x - length if x > length * 0.5 else x


func nearest(pos: Vector2, hint: int) -> int:
	var i := wrap_i(hint)
	var best := pos.distance_squared_to(pts[i])
	var guard := 0
	while guard < n:
		guard += 1
		var j := (i + 1) % n
		var dj := pos.distance_squared_to(pts[j])
		if dj < best:
			i = j
			best = dj
			continue
		j = (i - 1 + n) % n
		dj = pos.distance_squared_to(pts[j])
		if dj < best:
			i = j
			best = dj
			continue
		break
	return i


func nearest_global(pos: Vector2) -> int:
	var bi := 0
	var bd := INF
	for i in range(0, n, 4):
		var dd := pos.distance_squared_to(pts[i])
		if dd < bd:
			bd = dd
			bi = i
	return nearest(pos, bi)


func point_at(s: float, d: float) -> Vector2:
	var x := fposmod(s, length)
	var i := int(x / STEP)
	var f := (x - i * STEP) / STEP
	var j := (i + 1) % n
	var p := pts[i].lerp(pts[j], f)
	var nn := nrm[i].lerp(nrm[j], f).normalized()
	return p + nn * d


func dir_at(s: float) -> Vector2:
	var x := fposmod(s, length)
	var i := int(x / STEP)
	var f := (x - i * STEP) / STEP
	return tng[i].lerp(tng[(i + 1) % n], f).normalized()


func line_at(s: float) -> float:
	var x := fposmod(s, length)
	var i := int(x / STEP)
	var f := (x - i * STEP) / STEP
	return lerpf(line_off[i], line_off[(i + 1) % n], f)


func in_pit_zone(s: float) -> bool:
	var ss := s_signed(s)
	return ss >= PIT_IN0 and ss <= PIT_OUT1


## Centre of the pit lane (signed d) at s, or NAN outside the pit zone.
func pit_lane_d(s: float) -> float:
	var ss := s_signed(s)
	if ss < PIT_IN0 or ss > PIT_OUT1:
		return NAN
	var edge := HW - 0.8
	var d := PIT_D
	if ss < PIT_IN1:
		d = lerpf(edge, PIT_D, smoothstep(PIT_IN0, PIT_IN1, ss))
	elif ss > PIT_OUT0:
		d = lerpf(PIT_D, edge, smoothstep(PIT_OUT0, PIT_OUT1, ss))
	return d * pit_side


## Same as pit_lane_d but clamped to the pit zone (for drawing).
func pit_d_at(i: int) -> float:
	var ss := clampf(s_signed(i * STEP), PIT_IN0, PIT_OUT1)
	return pit_lane_d(ss)


func box_s(box: int) -> float:
	return BOX0 + box * BOX_GAP


func surface(s: float, i: int, d: float) -> int:
	var ad := absf(d)
	var side := 2 if d > 0.0 else 1
	if (side == 2) == (pit_side > 0) and in_pit_zone(s):
		if pit_wall_here(s) and ad >= PIT_WALL:
			return PIT
		var pl := pit_lane_d(s)
		if absf(d - pl) <= PIT_HW:
			return PIT
	if ad <= HW:
		return ASPHALT
	if ad <= HW + 1.3 and (kerb_in[i] & side) != 0:
		return KERB
	if info.get("theme", "") == "city":
		return ASPHALT
	if ad > HW + 2.2 and (gravel[i] & side) != 0:
		return GRAVEL
	return GRASS


## Wall distance (|d|) on the given side at sample i.
func wall(i: int, side: int, s: float) -> float:
	var w := HW + (run_r[i] if side > 0 else run_l[i])
	if side == pit_side:
		var ss := s_signed(s)
		if ss > PIT_IN0 - 40.0 and ss < PIT_OUT1 + 40.0:
			w = maxf(w, GARAGE)
	return w


## Is there a pit wall between the track and the pit lane here?
func pit_wall_here(s: float) -> bool:
	var ss := s_signed(s)
	return ss >= PIT_IN1 and ss <= PIT_OUT0


## Target speeds along the racing line for a car with these numbers.
func speed_profile(p: Dictionary, grip: float) -> PackedFloat32Array:
	var v := PackedFloat32Array()
	v.resize(n)
	var mu: float = p.mu * grip
	var df: float = p.df
	var vtop: float = pow(p.power / p.drag, 1.0 / 3.0)
	for i in n:
		var k := absf(line_k[i])
		var den := k - mu * df
		v[i] = vtop if den <= 1e-7 else minf(vtop, sqrt(mu * G / den))
	# braking (backwards, twice round for the wrap)
	var bmu: float = p.brake * grip * 0.9
	for _rep in 2:
		for q in n:
			var i := n - 1 - q
			var nx := v[(i + 1) % n]
			var load := G + df * nx * nx
			var lu := clampf(nx * nx * absf(line_k[i]) / (mu * load), 0.0, 1.0)
			var room := maxf(sqrt(maxf(1.0 - lu * lu, 0.0)), 0.3)
			var a: float = bmu * load * room + p.drag * nx * nx
			v[i] = minf(v[i], sqrt(nx * nx + 2.0 * a * STEP))
	# acceleration (forwards, twice round)
	for _rep in 2:
		for i in n:
			var cur := v[i]
			var load := G + df * cur * cur
			var lu := clampf(cur * cur * absf(line_k[i]) / (mu * load), 0.0, 1.0)
			var room := maxf(sqrt(maxf(1.0 - lu * lu, 0.0)), 0.2)
			var acc: float = minf(mu * load * 0.72 * room, minf(p.power / maxf(cur, 4.0), 15.0)) - p.drag * cur * cur - 0.12
			var j := (i + 1) % n
			v[j] = minf(v[j], sqrt(maxf(cur * cur + 2.0 * acc * STEP, 0.0)))
	return v


func profile_lap_time(v: PackedFloat32Array) -> float:
	var t := 0.0
	for i in n:
		t += STEP / maxf(v[i], 1.0)
	return t


# --- drawing ------------------------------------------------------------------

func _tri(a: Vector2, b: Vector2, c: Vector2, col: Color) -> void:
	_v.append(a)
	_v.append(b)
	_v.append(c)
	_c.append(col)
	_c.append(col)
	_c.append(col)


func _quad(a: Vector2, b: Vector2, c: Vector2, d: Vector2, col: Color) -> void:
	_tri(a, b, c, col)
	_tri(a, c, d, col)


## A band along the track between offsets d0 and d1 (callables or floats),
## from sample i0 for `count` samples.
func _band(i0: int, count: int, d0: Variant, d1: Variant, col: Color) -> void:
	for k in count:
		var i := wrap_i(i0 + k)
		var j := wrap_i(i0 + k + 1)
		var a0: float = d0.call(i) if d0 is Callable else d0
		var a1: float = d1.call(i) if d1 is Callable else d1
		var b0: float = d0.call(j) if d0 is Callable else d0
		var b1: float = d1.call(j) if d1 is Callable else d1
		_quad(pts[i] + nrm[i] * a0, pts[j] + nrm[j] * b0, pts[j] + nrm[j] * b1, pts[i] + nrm[i] * a1, col)


func _flush(z: int) -> MeshInstance2D:
	var mi := MeshInstance2D.new()
	if _v.size() > 0:
		var arr := []
		arr.resize(Mesh.ARRAY_MAX)
		arr[Mesh.ARRAY_VERTEX] = _v
		arr[Mesh.ARRAY_COLOR] = _c
		var mesh := ArrayMesh.new()
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
		mi.mesh = mesh
	mi.z_index = z
	add_child(mi)
	_v = PackedVector2Array()
	_c = PackedColorArray()
	return mi


func _draw_all() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = int(info.get("seed", 1)) * 31 + 7
	var bg := Color(theme.bg)
	var big := bounds.grow(700.0)
	# ground with large soft patches
	_quad(big.position, Vector2(big.end.x, big.position.y), big.end, Vector2(big.position.x, big.end.y), bg)
	var bg2 := Color(theme.bg2)
	for k in 70:
		var c := Vector2(rng.randf_range(big.position.x, big.end.x), rng.randf_range(big.position.y, big.end.y))
		var r := rng.randf_range(40.0, 140.0)
		var pts_c := 14
		var prev := c + Vector2(r, 0)
		for q in range(1, pts_c + 1):
			var a := TAU * q / pts_c
			var p := c + Vector2(cos(a), sin(a)) * r * (0.85 + 0.15 * sin(a * 3.0 + k))
			_tri(c, prev, p, bg2)
			prev = p
	_flush(-20)
	# run-off: mown grass strip along the walls, gravel traps, city pavements
	var run := Color(theme.runoff)
	var gcol := Color(theme.gravel)
	var city: bool = info.get("theme", "") == "city"
	_band(0, n, func(i): return -(HW + run_l[i]), -HW, run)
	_band(0, n, HW, func(i): return HW + run_r[i], run)
	if not city:
		for side: int in [1, 2]:
			var i := 0
			while i < n:
				if gravel[i] & side:
					var j := i
					while j < i + n and (gravel[wrap_i(j)] & side):
						j += 1
					var cnt := j - i
					if side == 1:
						_band(i, cnt, func(q): return -(HW + run_l[q] - 1.2), -(HW + 2.2), gcol)
					else:
						_band(i, cnt, HW + 2.2, func(q): return HW + run_r[q] - 1.2, gcol)
					i = j
				else:
					i += 1
	# pit lane asphalt and the garage apron
	var pit_col := Color("44474e")
	var i_in := idx_at(PIT_IN0)
	var cnt_pit := int((PIT_OUT1 - PIT_IN0) / STEP)
	var ps := float(pit_side)
	_band(i_in, cnt_pit, func(q): return pit_d_at(q) - PIT_HW * ps, func(q): return pit_d_at(q) + PIT_HW * ps, pit_col)
	var i_w := idx_at(PIT_IN1 - 10.0)
	var cnt_w := int((PIT_OUT0 - PIT_IN1 + 20.0) / STEP)
	_band(i_w, cnt_w, (PIT_D + PIT_HW) * ps, (GARAGE + 12.0) * ps, Color("2d3036"))
	_flush(-12)
	# asphalt, a darker rubbered racing line, edge lines
	_band(0, n, -HW - 0.4, HW + 0.4, ASPHALT_COL)
	_flush(-10)
	var rub := Color(0.13, 0.13, 0.15, 0.32)
	_band(0, n, func(i): return line_off[i] - 1.1, func(i): return line_off[i] + 1.1, rub)
	_band(0, n, func(i): return line_off[i] - 2.0, func(i): return line_off[i] - 1.1, Color(rub, 0.14))
	_band(0, n, func(i): return line_off[i] + 1.1, func(i): return line_off[i] + 2.0, Color(rub, 0.14))
	_flush(-9)
	_band(0, n, -HW + 0.25, -HW + 0.6, LINE_COL)
	_band(0, n, HW - 0.6, HW - 0.25, LINE_COL)
	# pit lane lines and the limiter boxes
	_band(i_in, cnt_pit, func(q): return pit_d_at(q) - (PIT_HW - 0.3) * ps, func(q): return pit_d_at(q) - (PIT_HW - 0.6) * ps, LINE_COL)
	for lim: float in [LIMIT0, LIMIT1]:
		_band(idx_at(lim), 1, (PIT_D - PIT_HW) * ps, (PIT_D + PIT_HW) * ps, Color("f2f2f2"))
	# kerbs: red/white blocks
	for side: int in [1, 2]:
		var sgn := -1.0 if side == 1 else 1.0
		for i in n:
			if kerb_in[i] & side:
				var col := KERB_RED if (i / 2) % 2 == 0 else KERB_WHITE
				_band(i, 1, sgn * (HW - 0.25), sgn * (HW + 1.3), col)
	# start/finish chequers and the grid boxes
	for row in 2:
		for k in 13:
			var dd := -HW + k * 1.0
			var col := Color("f5f5f5") if (k + row) % 2 == 0 else Color("1e1e22")
			var p := point_at(row * 1.0, dd)
			var tt := dir_at(row * 1.0)
			var nn := Vector2(-tt.y, tt.x)
			_quad(p, p + tt, p + tt + nn, p + nn, col)
	for g in 20:
		var gs := -14.0 - g * 9.0
		var gd := (-2.8 if g % 2 == 0 else 2.8)
		var c := point_at(gs, gd)
		var tt := dir_at(gs)
		var nn := Vector2(-tt.y, tt.x)
		var w := 2.6
		_quad(c + nn * -w * 0.5 + tt * 0.2, c + nn * w * 0.5 + tt * 0.2, c + nn * w * 0.5 - tt * 0.25, c + nn * -w * 0.5 - tt * 0.25, LINE_COL)
	# pit boxes
	for b in 8:
		var bs := box_s(b)
		var c := point_at(bs, BOX_D * ps)
		var tt := dir_at(bs)
		var nn := Vector2(-tt.y, tt.x) * ps
		var col: Color = team_cols[b] if b < team_cols.size() else Color("7b7f87")
		var hl := 3.2
		var hw := 1.45
		_quad(c - tt * hl - nn * hw, c + tt * hl - nn * hw, c + tt * hl - nn * (hw - 0.35), c - tt * hl - nn * (hw - 0.35), Color(col, 0.9))
		_quad(c - tt * hl + nn * hw, c + tt * hl + nn * hw, c + tt * hl + nn * (hw - 0.35), c - tt * hl + nn * (hw - 0.35), Color(col, 0.9))
	_flush(-8)
	# walls and tyre barriers
	var wall_col := Color("e7e7e4")
	var wall_dark := Color("b9bcc2")
	_band(0, n, func(i): return -wall(i, -1, i * STEP) - 0.9, func(i): return -wall(i, -1, i * STEP), wall_col)
	_band(0, n, func(i): return wall(i, 1, i * STEP), func(i): return wall(i, 1, i * STEP) + 0.9, wall_col)
	_band(0, n, func(i): return -wall(i, -1, i * STEP) - 0.9, func(i): return -wall(i, -1, i * STEP) - 0.55, wall_dark)
	_band(0, n, func(i): return wall(i, 1, i * STEP) + 0.55, func(i): return wall(i, 1, i * STEP) + 0.9, wall_dark)
	# pit wall
	_band(idx_at(PIT_IN1), int((PIT_OUT0 - PIT_IN1) / STEP), (PIT_WALL - 0.35) * ps, (PIT_WALL + 0.35) * ps, Color("dcdcd8"))
	_flush(-6)
	var scenery := Scenery.new()
	scenery.track = self
	scenery.rng_seed = rng.randi()
	scenery.z_index = 4
	add_child(scenery)
	var gantry := Gantry.new()
	gantry.track = self
	gantry.z_index = 6
	add_child(gantry)


func set_lights(k: int) -> void:
	lights = k
	for c in get_children():
		if c is Gantry:
			c.queue_redraw()


## Bucket the centreline so distance checks for scenery are quick.
func dist_to_track(p: Vector2) -> float:
	if _grid.is_empty():
		for i in range(0, n, 2):
			var key := Vector2i(floori(pts[i].x / 40.0), floori(pts[i].y / 40.0))
			if not _grid.has(key):
				_grid[key] = PackedInt32Array()
			_grid[key].append(i)
	var key := Vector2i(floori(p.x / 40.0), floori(p.y / 40.0))
	var best := INF
	for ox in range(-1, 2):
		for oy in range(-1, 2):
			var k2 := key + Vector2i(ox, oy)
			if _grid.has(k2):
				for i: int in _grid[k2]:
					best = minf(best, p.distance_to(pts[i]))
	return best


class Scenery extends Node2D:
	## Trees, buildings, grandstands, garages. Drawn once.
	var track: Track
	var rng_seed := 1

	func _draw() -> void:
		var t := track
		var rng := RandomNumberGenerator.new()
		rng.seed = rng_seed
		var city: bool = t.info.get("theme", "") == "city"
		var ps := float(t.pit_side)
		# garages along the pit lane
		for b in 8:
			var bs := t.box_s(b)
			var c := t.point_at(bs, (Track.GARAGE + 6.0) * ps)
			var tt := t.dir_at(bs)
			var nn := Vector2(-tt.y, tt.x) * ps
			var col: Color = t.team_cols[b] if b < t.team_cols.size() else Color("7b7f87")
			var hl := 11.5
			var poly := PackedVector2Array([c - tt * hl - nn * 6.0, c + tt * hl - nn * 6.0, c + tt * hl + nn * 6.5, c - tt * hl + nn * 6.5])
			draw_colored_polygon(poly, Color("30343b"))
			var stripe := PackedVector2Array([c - tt * hl - nn * 6.0, c + tt * hl - nn * 6.0, c + tt * hl - nn * 4.6, c - tt * hl - nn * 4.6])
			draw_colored_polygon(stripe, col)
			# mechanics waiting in front of the box
			var front := t.point_at(bs, (Track.PIT_D + Track.PIT_HW + 1.4) * ps)
			for q in 4:
				var mp := front + tt * (q - 1.5) * 2.4
				draw_circle(mp, 0.55, col.darkened(0.2))
				draw_circle(mp, 0.33, Color("f1d1b0"))
		# a long roof over the garages
		var r0 := t.idx_at(Track.BOX0 - 18.0)
		var r1 := int((8 * Track.BOX_GAP + 18.0) / Track.STEP)
		var roof := PackedVector2Array()
		for k in r1 + 1:
			var i := t.wrap_i(r0 + k)
			roof.append(t.pts[i] + t.nrm[i] * (Track.GARAGE + 12.6) * ps)
		for k in range(r1, -1, -1):
			var i := t.wrap_i(r0 + k)
			roof.append(t.pts[i] + t.nrm[i] * (Track.GARAGE + 20.0) * ps)
		draw_colored_polygon(roof, Color("dfe3e8"))
		# grandstands opposite the pits and at the slowest corners
		var stands: Array = [[-90.0, -1.0], [-10.0, -1.0], [70.0, -1.0]]
		var slow: Array = []
		for i in range(0, t.n, 3):
			if absf(t.curv[i]) > 1.0 / 45.0:
				slow.append(i)
		var picked := 0
		var last := -9999
		for i: int in slow:
			if i - last > 120 and picked < 4:
				var side := -1.0 if t.curv[i] > 0.0 else 1.0  # outside of the corner
				stands.append([i * Track.STEP, side])
				last = i
				picked += 1
		for st in stands:
			var s: float = st[0]
			var side: float = -ps if st[1] == -1.0 and s > -200.0 and s < 200.0 else st[1]
			var i := t.idx_at(s)
			var wd := t.wall(i, int(side), s) + 3.0
			var c := t.point_at(s, (wd + 7.0) * side)
			var tt := t.dir_at(s)
			var nn := Vector2(-tt.y, tt.x) * side
			var hl := 24.0
			draw_colored_polygon(PackedVector2Array([c - tt * hl - nn * 6.0, c + tt * hl - nn * 6.0, c + tt * hl + nn * 7.0, c - tt * hl + nn * 7.0]), Color("5b6270"))
			for row in 6:
				for k in 38:
					if rng.randf() < 0.12:
						continue
					var p := c - tt * (hl - 1.2) + tt * k * 1.22 + nn * (-4.8 + row * 1.9)
					var hue := rng.randf()
					draw_rect(Rect2(p - Vector2(0.45, 0.45), Vector2(0.9, 0.9)), Color.from_hsv(hue, 0.55, 0.95))
			draw_colored_polygon(PackedVector2Array([c - tt * hl + nn * 7.0, c + tt * hl + nn * 7.0, c + tt * hl + nn * 9.5, c - tt * hl + nn * 9.5]), Color("eef1f4"))
		if city:
			_buildings(rng)
		else:
			_trees(rng)

	func _trees(rng: RandomNumberGenerator) -> void:
		var t := track
		var count: int = t.theme.trees
		var big := t.bounds.grow(260.0)
		var tc := Color(t.theme.tree)
		var tc2 := Color(t.theme.tree2)
		var shadow := Color(0, 0, 0, 0.16)
		var placed := 0
		var tries := 0
		var desert: bool = t.info.get("theme", "") == "desert"
		var list: Array = []
		while placed < count and tries < count * 12:
			tries += 1
			var p := Vector2(rng.randf_range(big.position.x, big.end.x), rng.randf_range(big.position.y, big.end.y))
			var dd := t.dist_to_track(p)
			if dd < 38.0:
				continue
			if p.distance_to(t.pts[0]) < 260.0:
				continue
			var r := rng.randf_range(2.6, 5.2) if not desert else rng.randf_range(1.2, 2.6)
			list.append([p, r])
			placed += 1
		list.sort_custom(func(a, b): return a[0].y < b[0].y)
		for it in list:
			draw_circle(it[0] + Vector2(1.6, 2.0), it[1], shadow)
		for it in list:
			var p: Vector2 = it[0]
			var r: float = it[1]
			draw_circle(p, r, tc)
			draw_circle(p + Vector2(-r * 0.25, -r * 0.25), r * 0.62, tc2)

	func _buildings(rng: RandomNumberGenerator) -> void:
		var t := track
		var cols := [Color("d98e5f"), Color("e8c07d"), Color("c96f4a"), Color("efe2c8"), Color("b9785a"), Color("e3a86b")]
		for side: int in [-1, 1]:
			var s := 0.0
			while s < t.length:
				var depth := rng.randf_range(14.0, 30.0)
				var wide := rng.randf_range(14.0, 26.0)
				var i := t.idx_at(s)
				var wd := t.wall(i, side, s) + 3.0
				var ss := t.s_signed(s)
				if side == t.pit_side and ss > Track.PIT_IN0 - 60.0 and ss < Track.PIT_OUT1 + 60.0:
					s += 30.0
					continue
				var c := t.point_at(s, (wd + depth * 0.5) * side)
				var tt := t.dir_at(s)
				var nn := Vector2(-tt.y, tt.x)
				var corners := [c - tt * wide * 0.5 - nn * depth * 0.5, c + tt * wide * 0.5 - nn * depth * 0.5,
					c + tt * wide * 0.5 + nn * depth * 0.5, c - tt * wide * 0.5 + nn * depth * 0.5]
				var ok := true
				for q: Vector2 in corners:
					if t.dist_to_track(q) < Track.HW + 5.0:
						ok = false
				if ok:
					var col: Color = cols[rng.randi() % cols.size()]
					draw_colored_polygon(PackedVector2Array(corners), col.darkened(0.25))
					var inset: Array = []
					for q: Vector2 in corners:
						inset.append(q.lerp(c, 0.12) + Vector2(-0.8, -1.2))
					draw_colored_polygon(PackedVector2Array(inset), col)
				s += wide + rng.randf_range(2.0, 6.0)


class Gantry extends Node2D:
	## The start lights bridge over the grid.
	var track: Track

	func _draw() -> void:
		var t := track
		var s := 6.0
		var tt := t.dir_at(s)
		var nn := Vector2(-tt.y, tt.x)
		var a := t.point_at(s, -Track.HW - 2.0)
		var b := t.point_at(s, Track.HW + 2.0)
		draw_colored_polygon(PackedVector2Array([a - tt * 0.9, b - tt * 0.9, b + tt * 0.9, a + tt * 0.9]), Color("23262b"))
		for k in 5:
			var p := t.point_at(s, -3.2 + k * 1.6)
			var on := t.lights > k
			var col := Color("ff2a1f") if on else Color("40444b")
			if t.lights == -1:
				col = Color("3ad15a")
			draw_circle(p, 0.6, col)
			if on:
				draw_circle(p, 1.1, Color(1.0, 0.2, 0.1, 0.25))
