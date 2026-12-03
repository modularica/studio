class_name Track
extends Node
## A circuit. Rebuilds the centreline from the control points with the same
## centripetal Catmull-Rom as art_src/make_tracks.py, then works out edges,
## kerbs, run-off, walls, the pit lane, the racing line and the hills.
## TrackView draws it in 3D.
##
## Track coordinates: `s` = metres from the start/finish line along the
## centreline, `d` = metres to the right of it (positive = right normal).
## The 2D plane (x, y) is the 3D ground plane (x, z); height is separate.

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
	"park": {"bg": "5d9b46", "bg2": "6fae52", "tree": "3d7a34", "tree2": "4f8f3f", "gravel": "d9c296", "runoff": "74b058", "run": 16.0, "trees": 1000, "hills": 1.0},
	"forest": {"bg": "4c8639", "bg2": "5b9744", "tree": "3a7535", "tree2": "4f8c44", "gravel": "d4bd8e", "runoff": "65a04c", "run": 11.0, "trees": 2400, "hills": 1.45},
	"desert": {"bg": "d6b37a", "bg2": "c9a468", "tree": "7d8c4f", "tree2": "98a560", "gravel": "e6cc95", "runoff": "d2b27a", "run": 18.0, "trees": 320, "hills": 0.55},
	"city": {"bg": "aaa49a", "bg2": "9e988e", "tree": "4f8a3d", "tree2": "5c9a47", "gravel": "d9c296", "runoff": "8f9196", "run": 3.6, "trees": 0, "hills": 0.45},
	"coast": {"bg": "63a24a", "bg2": "74b358", "tree": "3f7f3a", "tree2": "559a49", "gravel": "e2cda0", "runoff": "76b45a", "run": 14.0, "trees": 800, "hills": 1.0},
	"blossom": {"bg": "62a14b", "bg2": "72b257", "tree": "f0a6c4", "tree2": "e58db2", "gravel": "dcc69c", "runoff": "74b058", "run": 14.0, "trees": 900, "hills": 1.15},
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
var h := PackedFloat32Array()       # height of the centreline (m)
var slope := PackedFloat32Array()   # dh/ds
var vcurv := PackedFloat32Array()   # d2h/ds2 (negative over a crest)
var pit_side := 1
var bounds := Rect2()
var lights := 0          # start lights on (0-5), -1 = off/green
var team_cols: Array = []   # garage colours, index = box
var team_names: Array = []

var _grid := {}


func build(data: Dictionary) -> void:
	info = data
	theme = THEMES.get(data.get("theme", "park"), THEMES["park"])
	_centreline(data.ctrl, float(data.start))
	_elevation()
	_features()
	_racing_line(data.line)


## Same as build (kept for the lap time estimates).
func build_light(data: Dictionary) -> void:
	build(data)


## Rolling hills along the lap, flat along the pit straight, then smoothed
## so crests are round (a car gets light over them, but not too light).
func _elevation() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = int(info.get("seed", 1)) * 977 + 13
	var k_hills: float = theme.get("hills", 1.0)
	var amp := [11.0, 7.0, 4.2, 2.6, 1.4]
	var ph: Array = []
	for k in amp.size():
		ph.append(rng.randf_range(0.0, TAU))
	var raw := PackedFloat32Array()
	raw.resize(n)
	var flat := 0.0
	var cnt := 0
	for i in n:
		var x := float(i) / float(n)
		var v := 0.0
		for k in amp.size():
			v += float(amp[k]) * sin(TAU * float(k + 1) * x + float(ph[k]))
		raw[i] = v * k_hills
		if absf(s_signed(i * STEP)) < 230.0:
			flat += raw[i]
			cnt += 1
	flat /= maxf(float(cnt), 1.0)
	var hh := PackedFloat32Array()
	hh.resize(n)
	for i in n:
		var w := smoothstep(220.0, 520.0, absf(s_signed(i * STEP)))
		hh[i] = lerpf(flat, raw[i], w)
	# gaussian smoothing, sigma 30 m
	var sig := 30.0 / STEP
	var r := int(sig * 3.0)
	var ker := PackedFloat32Array()
	var ksum := 0.0
	for o in range(-r, r + 1):
		var g := exp(-0.5 * float(o * o) / (sig * sig))
		ker.append(g)
		ksum += g
	h.resize(n)
	for i in n:
		var acc := 0.0
		for o in range(-r, r + 1):
			acc += hh[(i + o + n) % n] * ker[o + r]
		h[i] = acc / ksum
	slope.resize(n)
	vcurv.resize(n)
	for i in n:
		slope[i] = (h[(i + 2) % n] - h[(i - 2 + n) % n]) / (4.0 * STEP)
		vcurv[i] = (h[(i + 4) % n] - 2.0 * h[i] + h[(i - 4 + n) % n]) / pow(4.0 * STEP, 2.0)


func height_at(s: float) -> float:
	return _lerp_at(h, s)


func slope_at(s: float) -> float:
	return _lerp_at(slope, s)


func vcurv_at(s: float) -> float:
	return _lerp_at(vcurv, s)


func _lerp_at(a: PackedFloat32Array, s: float) -> float:
	var x := fposmod(s, length)
	var i := mini(int(x / STEP), n - 1)
	var f := (x - i * STEP) / STEP
	return lerpf(a[i], a[(i + 1) % n], f)


## A point on the track in 3D (ground plane x, z; height y).
func point3(s: float, d: float, lift := 0.0) -> Vector3:
	var p := point_at(s, d)
	return Vector3(p.x, height_at(s) + lift, p.y)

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
## Hills count: uphill brakes for you and slows the exit, a crest takes grip.
func speed_profile(p: Dictionary, grip: float) -> PackedFloat32Array:
	return speed_profiles(p, grip)[0]


## [target speeds, fastest speed you can still brake from for what is ahead]
func speed_profiles(p: Dictionary, grip: float) -> Array:
	var v := PackedFloat32Array()
	v.resize(n)
	var mu: float = p.mu * grip
	var df: float = p.df
	for i in n:
		var k := absf(line_k[i])
		var den := k - mu * (df + clampf(vcurv[i], -0.0009, 0.0009))
		v[i] = 140.0 if den <= 1e-7 else minf(140.0, sqrt(mu * G / den))
	# braking (backwards, twice round for the wrap)
	var bmu: float = p.brake * grip * 0.9
	for _rep in 2:
		for q in n:
			var i := n - 1 - q
			var nx := v[(i + 1) % n]
			var load := G * clampf(1.0 + vcurv[i] * nx * nx / G, 0.72, 1.3) + df * nx * nx
			var lu := clampf(nx * nx * absf(line_k[i]) / (mu * load), 0.0, 1.0)
			var room := maxf(sqrt(maxf(1.0 - lu * lu, 0.0)), 0.3)
			var a: float = bmu * load * room + p.drag * nx * nx + G * slope[i]
			v[i] = minf(v[i], sqrt(nx * nx + 2.0 * maxf(a, 2.0) * STEP))
	var vb := v.duplicate()
	# acceleration (forwards, twice round)
	for _rep in 2:
		for i in n:
			var cur := v[i]
			var load := G * clampf(1.0 + vcurv[i] * cur * cur / G, 0.72, 1.3) + df * cur * cur
			var lu := clampf(cur * cur * absf(line_k[i]) / (mu * load), 0.0, 1.0)
			var room := maxf(sqrt(maxf(1.0 - lu * lu, 0.0)), 0.2)
			var acc: float = minf(mu * load * 0.72 * room, minf(p.power / maxf(cur, 4.0), 15.0)) - p.drag * cur * cur - 0.12 - G * slope[i]
			var j := (i + 1) % n
			v[j] = minf(v[j], sqrt(maxf(cur * cur + 2.0 * acc * STEP, 0.0)))
	return [v, vb]


func profile_lap_time(v: PackedFloat32Array) -> float:
	var t := 0.0
	for i in n:
		t += STEP / maxf(v[i], 1.0)
	return t


# --- drawing ------------------------------------------------------------------

func set_lights(k: int) -> void:
	lights = k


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
