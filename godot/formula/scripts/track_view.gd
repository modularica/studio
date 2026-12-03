class_name TrackView
extends Node3D
## The circuit in 3D: terrain that follows the hills, asphalt, kerbs, lines,
## run-off and gravel, barriers, the pit lane with garages, grandstands with
## a crowd, trees or houses, the start gantry, sponsor boards, sun and sky.
## Everything is built from the Track's numbers once, when a session starts.

var t: Track
var shadows := true
var yaw := 0.0
var toward_cam := Vector2(0, 1)   # ground direction pointing at the camera
var mats := {}
var lamps: Array = []
var _lights := -99
var _gx0 := 0.0
var _gz0 := 0.0
var _gs := 10.0
var _gnx := 0
var _gnz := 0
var _gh := PackedFloat32Array()
var _stand_spots: Array = []
var rng := RandomNumberGenerator.new()
var sun_dir := Vector3(0, 1, 0)    # towards the sun

## Buildings, stands and trees between the camera and your car are cut
## away (dithered, so no sorting) so they never hide the car.
const TALL_SHADER := """
shader_type spatial;
render_mode cull_disabled;
uniform vec3 focus = vec3(0.0, -10000.0, 0.0);
uniform float radius = 0.17;
uniform float rough = 0.85;
varying vec3 wpos;

void vertex() {
	wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
	vec3 c = COLOR.rgb;
	ALBEDO = mix(pow((c + 0.055) / 1.055, vec3(2.4)), c / 12.92, lessThan(c, vec3(0.04045)));
	ROUGHNESS = rough;
	if (PROJECTION_MATRIX[3][3] < 0.5) {
		vec4 fv = VIEW_MATRIX * vec4(focus, 1.0);
		vec4 mv = VIEW_MATRIX * vec4(wpos, 1.0);
		if (mv.z > fv.z + 2.5) {
			vec4 fp = PROJECTION_MATRIX * fv;
			vec4 mp = PROJECTION_MATRIX * mv;
			vec2 d = (mp.xy / mp.w - fp.xy / fp.w) * vec2(VIEWPORT_SIZE.x / VIEWPORT_SIZE.y, 1.0);
			float k = 1.0 - smoothstep(radius * 0.7, radius, length(d));
			if (k > 0.0) {
				int x = int(mod(FRAGCOORD.x, 4.0));
				int y = int(mod(FRAGCOORD.y, 4.0));
				float bayer[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
				if (k * 0.9 > (bayer[y * 4 + x] + 0.5) / 16.0) {
					discard;
				}
			}
		}
	}
}
"""


func build(track: Track, opt: Dictionary) -> void:
	t = track
	shadows = bool(opt.get("shadows", true))
	yaw = float(opt.get("yaw", 0.0))
	toward_cam = Vector2(sin(yaw), cos(yaw))
	rng.seed = int(t.info.get("seed", 1)) * 131 + 5
	_materials()
	_environment()
	sun_dir = (Basis(Vector3.UP, yaw + deg_to_rad(35.0)) * Basis(Vector3.RIGHT, deg_to_rad(-52.0))).z
	_terrain()
	_surfaces()
	_walls()
	_pit()
	_stands()
	if t.info.get("theme", "") == "city":
		_houses()
	else:
		_trees()
	_gantry()
	_boards()


# --- materials ------------------------------------------------------------------

func _tex(freq: float, octaves: int, lo: Color, hi: Color, kind := FastNoiseLite.TYPE_SIMPLEX_SMOOTH, size := 256) -> ImageTexture:
	var nz := FastNoiseLite.new()
	nz.noise_type = kind
	nz.frequency = freq
	nz.fractal_octaves = octaves
	nz.seed = rng.randi()
	var img: Image = nz.get_seamless_image(size, size)
	img.convert(Image.FORMAT_RGB8)
	for y in size:
		for x in size:
			var a := img.get_pixel(x, y).r
			img.set_pixel(x, y, lo.lerp(hi, a))
	img.generate_mipmaps()
	return ImageTexture.create_from_image(img)


func _mat(tex: Texture2D = null, scale := 1.0, rough := 0.95) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.vertex_color_use_as_albedo = true
	m.vertex_color_is_srgb = true
	m.roughness = rough
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	if tex:
		m.albedo_texture = tex
		m.uv1_scale = Vector3(scale, scale, 1.0)
		m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	return m


func _materials() -> void:
	var grass := _tex(0.045, 4, Color(0.7, 0.74, 0.68), Color(1, 1, 1))
	var fine := _tex(0.22, 3, Color(0.86, 0.86, 0.87), Color(1, 1, 1), FastNoiseLite.TYPE_VALUE)
	var grit := _tex(0.5, 2, Color(0.74, 0.72, 0.7), Color(1, 1, 1), FastNoiseLite.TYPE_VALUE)
	mats["ground"] = _mat(grass, 1.0 / 14.0, 1.0)
	mats["runoff"] = _mat(grass, 1.0 / 6.0, 1.0)
	mats["asphalt"] = _mat(fine, 1.0 / 3.0, 0.88)
	mats["gravel"] = _mat(grit, 1.0 / 2.0, 1.0)
	mats["flat"] = _mat(null, 1.0, 0.8)
	var sh := Shader.new()
	sh.code = TALL_SHADER
	var tall := ShaderMaterial.new()
	tall.shader = sh
	mats["tall"] = tall
	var a := _mat(null, 1.0, 0.9)
	a.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	a.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	mats["alpha"] = a
	for nm in ["off", "red", "green"]:
		var lm := StandardMaterial3D.new()
		lm.albedo_color = {"off": Color("2b1d1d"), "red": Color("ff2a1f"), "green": Color("3ad15a")}[nm]
		if nm != "off":
			lm.emission_enabled = true
			lm.emission = lm.albedo_color
			lm.emission_energy_multiplier = 2.5
		mats["lamp_" + nm] = lm


func _environment() -> void:
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(t.theme.bg).darkened(0.05)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.8, 0.86, 1.0)
	env.ambient_light_energy = 0.44
	env.tonemap_mode = Environment.TONE_MAPPER_LINEAR
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)
	var sun := DirectionalLight3D.new()
	# from behind the camera, on the right: the faces you see are lit and
	# shadows fall away up the screen
	sun.rotation_degrees = Vector3(-52.0, rad_to_deg(yaw) + 35.0, 0.0)
	# The Compatibility renderer draws a light with shadows in an extra pass
	# that brings the ambient light again (tests/light_test.gd measures it),
	# so with shadows on both are set much lower to look the same.
	sun.light_energy = 0.3 if shadows else 0.72
	env.ambient_light_energy = 0.42 if shadows else 0.5
	sun.shadow_opacity = 0.85
	sun.light_color = Color(1.0, 0.96, 0.9)
	sun.shadow_enabled = shadows
	sun.shadow_bias = 0.08
	sun.shadow_normal_bias = 1.6
	sun.shadow_blur = 1.4
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
	sun.directional_shadow_max_distance = 330.0
	add_child(sun)


## Adds MB geometry, split into squares so only what is on screen is drawn.
func _add(mb: MB, mat: Material, cast := false) -> void:
	for part: MB in mb.split():
		add_child(part.instance(mat, cast))


## Many copies of a mesh ([Transform3D, Color] items), split into squares.
func _scatter(mesh: Mesh, items: Array, mat: Material, cast: bool) -> void:
	var cells := {}
	for it: Array in items:
		var tr: Transform3D = it[0]
		var key := Vector2i(floori(tr.origin.x / 160.0), floori(tr.origin.z / 160.0))
		if not cells.has(key):
			cells[key] = []
		cells[key].append(it)
	for key in cells:
		var list: Array = cells[key]
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.use_colors = true
		mm.mesh = mesh
		mm.instance_count = list.size()
		for k in list.size():
			mm.set_instance_transform(k, list[k][0])
			mm.set_instance_color(k, list[k][1])
		var mmi := MultiMeshInstance3D.new()
		mmi.multimesh = mm
		mmi.material_override = mat
		mmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if cast else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(mmi)


# --- terrain --------------------------------------------------------------------

## Ground height at a point (for trees, stands and houses).
func ground_h(x: float, z: float) -> float:
	var fx := clampf((x - _gx0) / _gs, 0.0, float(_gnx - 1) - 0.001)
	var fz := clampf((z - _gz0) / _gs, 0.0, float(_gnz - 1) - 0.001)
	var ix := int(fx)
	var iz := int(fz)
	var ax := fx - ix
	var az := fz - iz
	var h00 := _gh[iz * _gnx + ix]
	var h10 := _gh[iz * _gnx + ix + 1]
	var h01 := _gh[(iz + 1) * _gnx + ix]
	var h11 := _gh[(iz + 1) * _gnx + ix + 1]
	return lerpf(lerpf(h00, h10, ax), lerpf(h01, h11, ax), az)


func _terrain() -> void:
	var r := t.bounds.grow(460.0)
	_gx0 = r.position.x
	_gz0 = r.position.y
	_gnx = int(r.size.x / _gs) + 2
	_gnz = int(r.size.y / _gs) + 2
	var cells := _gnx * _gnz
	var best := PackedFloat32Array()
	best.resize(cells)
	best.fill(1e12)
	var th := PackedFloat32Array()
	th.resize(cells)
	var rc := 12
	for i in range(0, t.n, 3):
		var p := t.pts[i]
		var cx := int((p.x - _gx0) / _gs)
		var cz := int((p.y - _gz0) / _gs)
		var hh := t.h[i]
		for oz in range(-rc, rc + 1):
			var zz := cz + oz
			if zz < 0 or zz >= _gnz:
				continue
			var dz := _gz0 + zz * _gs - p.y
			var row := zz * _gnx
			for ox in range(-rc, rc + 1):
				var xx := cx + ox
				if xx < 0 or xx >= _gnx:
					continue
				var dx := _gx0 + xx * _gs - p.x
				var d2 := dx * dx + dz * dz
				var k := row + xx
				if d2 < best[k]:
					best[k] = d2
					th[k] = hh
	var nz := FastNoiseLite.new()
	nz.seed = rng.randi()
	nz.frequency = 0.0045
	nz.fractal_octaves = 3
	var tint := FastNoiseLite.new()
	tint.seed = rng.randi()
	tint.frequency = 0.012
	var hills: float = t.theme.get("hills", 1.0)
	var avg := 0.0
	for q in t.n:
		avg += t.h[q]
	avg /= float(t.n)
	_gh.resize(cells)
	var cols := PackedColorArray()
	cols.resize(cells)
	var bg := Color(t.theme.bg)
	var bg2 := Color(t.theme.bg2)
	for zz in _gnz:
		for xx in _gnx:
			var k := zz * _gnx + xx
			var wx := _gx0 + xx * _gs
			var wz := _gz0 + zz * _gs
			var far := avg + nz.get_noise_2d(wx, wz) * 18.0 * hills
			var dist := sqrt(best[k])
			var w := smoothstep(34.0, 140.0, dist)
			_gh[k] = lerpf(th[k] - 0.3, far, w) if dist < 1e5 else far
			var tn := tint.get_noise_2d(wx, wz) * 0.5 + 0.5
			cols[k] = bg.lerp(bg2, smoothstep(0.35, 0.75, tn))
	var verts := PackedVector3Array()
	var norms := PackedVector3Array()
	var uvs := PackedVector2Array()
	verts.resize(cells)
	norms.resize(cells)
	uvs.resize(cells)
	var flat_l := sun_dir.y
	var hi_col := Color(1.0, 0.96, 0.78)
	var lo_col := Color(0.62, 0.72, 0.82)
	for zz in _gnz:
		for xx in _gnx:
			var k := zz * _gnx + xx
			var wx := _gx0 + xx * _gs
			var wz := _gz0 + zz * _gs
			verts[k] = Vector3(wx, _gh[k], wz)
			var hl := _gh[zz * _gnx + maxi(xx - 1, 0)]
			var hr := _gh[zz * _gnx + mini(xx + 1, _gnx - 1)]
			var hd := _gh[maxi(zz - 1, 0) * _gnx + xx]
			var hu := _gh[mini(zz + 1, _gnz - 1) * _gnx + xx]
			var nn := Vector3(hl - hr, 2.0 * _gs, hd - hu).normalized()
			norms[k] = nn
			uvs[k] = Vector2(wx, wz)
			# painted hill shading and height tint, so slopes read from above
			var shade := clampf(1.0 + 2.4 * (nn.dot(sun_dir) - flat_l), 0.62, 1.3)
			var ht := clampf((_gh[k] - avg) / 40.0, -1.0, 1.0)
			var cc := cols[k] * shade
			cc = cc.lerp(cc * (hi_col if ht > 0.0 else lo_col), absf(ht) * 0.28)
			cc.a = 1.0
			cols[k] = cc
	# tiles of 16 x 16 cells, so only the ones on screen are drawn
	var T := 16
	var tz := 0
	while tz < _gnz - 1:
		var tx := 0
		while tx < _gnx - 1:
			var x1 := mini(tx + T, _gnx - 1)
			var z1 := mini(tz + T, _gnz - 1)
			var w := x1 - tx + 1
			var lv := PackedVector3Array()
			var ln := PackedVector3Array()
			var lc := PackedColorArray()
			var lu := PackedVector2Array()
			for zz in range(tz, z1 + 1):
				for xx in range(tx, x1 + 1):
					var k := zz * _gnx + xx
					lv.append(verts[k])
					ln.append(norms[k])
					lc.append(cols[k])
					lu.append(uvs[k])
			var idx := PackedInt32Array()
			for zz in z1 - tz:
				for xx in x1 - tx:
					var a := zz * w + xx
					idx.append_array([a, a + 1, a + w, a + 1, a + w + 1, a + w])
			var arr := []
			arr.resize(Mesh.ARRAY_MAX)
			arr[Mesh.ARRAY_VERTEX] = lv
			arr[Mesh.ARRAY_NORMAL] = ln
			arr[Mesh.ARRAY_COLOR] = lc
			arr[Mesh.ARRAY_TEX_UV] = lu
			arr[Mesh.ARRAY_INDEX] = idx
			var mesh := ArrayMesh.new()
			mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
			var mi := MeshInstance3D.new()
			mi.mesh = mesh
			mi.material_override = mats.ground
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			add_child(mi)
			tx += T
		tz += T


# --- track surfaces ---------------------------------------------------------------

func _p(i: int, d: float, lift := 0.0) -> Vector3:
	var j := t.wrap_i(i)
	var q := t.pts[j] + t.nrm[j] * d
	return Vector3(q.x, t.h[j] + lift, q.y)


## Brightness of the track surface at sample i: uphill towards the sun
## is lighter, away from it darker (painted, like the terrain).
func _slope_shade(i: int) -> float:
	var tg := t.tng[i]
	var n := Vector3(-tg.x * t.slope[i], 1.0, -tg.y * t.slope[i]).normalized()
	return clampf(1.0 + 3.2 * (n.dot(sun_dir) - sun_dir.y), 0.72, 1.28)


## A band along the track from sample i0 for `count` samples between the
## offsets d0 and d1 (numbers or callables of the sample index).
func _band(mb: MB, i0: int, count: int, d0: Variant, d1: Variant, lift: float, col: Variant, uv := false) -> void:
	for k in count:
		var i := t.wrap_i(i0 + k)
		var j := t.wrap_i(i0 + k + 1)
		var a0: float = d0.call(i) if d0 is Callable else d0
		var a1: float = d1.call(i) if d1 is Callable else d1
		var b0: float = d0.call(j) if d0 is Callable else d0
		var b1: float = d1.call(j) if d1 is Callable else d1
		var cc: Color = col.call(i) if col is Callable else col
		if cc.a >= 1.0:
			cc = cc * _slope_shade(i)
			cc.a = 1.0
		var pa := _p(i, a0, lift)
		var pb := _p(j, b0, lift)
		var pc := _p(j, b1, lift)
		var pd := _p(i, a1, lift)
		var n := (pb - pa).cross(pd - pa).normalized()
		if n.y < 0.0:
			n = -n
		if uv:
			var s0 := float(i0 + k) * Track.STEP
			var s1 := s0 + Track.STEP
			mb.quad(pa, pb, pc, pd, n, cc, [Vector2(a0, s0), Vector2(b0, s1), Vector2(b1, s1), Vector2(a1, s0)])
		else:
			mb.quad(pa, pb, pc, pd, n, cc)


func _surfaces() -> void:
	var n := t.n
	var city: bool = t.info.get("theme", "") == "city"
	var ps := float(t.pit_side)
	# run-off (mown stripes), or pavement in town
	var ro := MB.new()
	var run := Color(t.theme.runoff)
	var stripe := func(i: int) -> Color:
		return run if city or (i / 6) % 2 == 0 else run.darkened(0.1)
	_band(ro, 0, n, func(i): return -t.wall(i, -1, i * Track.STEP) - 0.2, -Track.HW - 0.3, -0.03, stripe, true)
	_band(ro, 0, n, Track.HW + 0.3, func(i): return t.wall(i, 1, i * Track.STEP) + 0.2, -0.03, stripe, true)
	_add(ro, mats.flat if city else mats.runoff)
	# gravel traps
	if not city:
		var gv := MB.new()
		var gcol := Color(t.theme.gravel)
		for side: int in [1, 2]:
			var i := 0
			while i < n:
				if t.gravel[i] & side:
					var j := i
					while j < i + n and (t.gravel[t.wrap_i(j)] & side):
						j += 1
					if side == 1:
						_band(gv, i, j - i, func(q): return -(Track.HW + t.run_l[q] - 1.2), -(Track.HW + 2.2), -0.015, gcol, true)
					else:
						_band(gv, i, j - i, Track.HW + 2.2, func(q): return Track.HW + t.run_r[q] - 1.2, -0.015, gcol, true)
					i = j
				else:
					i += 1
		_add(gv, mats.gravel)
	# asphalt: track and pit lane
	var asp := MB.new()
	var acol := Color("3d4047")
	_band(asp, 0, n, -Track.HW - 0.35, Track.HW + 0.35, 0.0, acol, true)
	var i_in := t.idx_at(Track.PIT_IN0)
	var cnt := int((Track.PIT_OUT1 - Track.PIT_IN0) / Track.STEP)
	_band(asp, i_in, cnt, func(q): return t.pit_d_at(q) - Track.PIT_HW * ps, func(q): return t.pit_d_at(q) + Track.PIT_HW * ps, 0.002, Color("55585f"), true)
	var i_w := t.idx_at(Track.PIT_IN1 - 6.0)
	var cnt_w := int((Track.PIT_OUT0 - Track.PIT_IN1 + 12.0) / Track.STEP)
	_band(asp, i_w, cnt_w, (Track.PIT_WALL + 0.3) * ps, (Track.GARAGE + 0.2) * ps, 0.001, Color("5b5e65"), true)
	_add(asp, mats.asphalt)
	# paint: rubber line, edge lines, pit lines, start line, grid, boxes
	var al := MB.new()
	_band(al, 0, n, func(i): return t.line_off[i] - 1.0, func(i): return t.line_off[i] + 1.0, 0.006, Color(0.1, 0.1, 0.12, 0.22))
	_add(al, mats.alpha)
	var pt := MB.new()
	var white := Color("f1f1ee")
	_band(pt, 0, n, -Track.HW + 0.25, -Track.HW + 0.6, 0.012, white)
	_band(pt, 0, n, Track.HW - 0.6, Track.HW - 0.25, 0.012, white)
	_band(pt, i_in, cnt, func(q): return t.pit_d_at(q) - (Track.PIT_HW - 0.3) * ps, func(q): return t.pit_d_at(q) - (Track.PIT_HW - 0.55) * ps, 0.012, white)
	var yel := Color("f2c94c")
	_band(pt, i_w, cnt_w, (Track.BOX_D - 1.75) * ps, (Track.BOX_D - 1.6) * ps, 0.013, yel)
	for lim: float in [Track.LIMIT0, Track.LIMIT1]:
		_band(pt, t.idx_at(lim), 1, (Track.PIT_D - Track.PIT_HW) * ps, (Track.PIT_D + Track.PIT_HW) * ps, 0.013, white)
	for row in 2:
		for k in 13:
			var dd := -Track.HW + k * 1.0
			var col := Color("f5f5f5") if (k + row) % 2 == 0 else Color("1c1d21")
			var i0 := row
			pt.quad(_p(i0, dd, 0.014), _p(i0 + 1, dd, 0.014), _p(i0 + 1, dd + 1.0, 0.014), _p(i0, dd + 1.0, 0.014), Vector3.UP, col)
	for g in 20:
		var gs := -14.0 - g * 9.0
		var gd := -2.8 if g % 2 == 0 else 2.8
		var gi := t.idx_at(gs)
		pt.quad(_p(gi, gd - 1.3, 0.014), _p(gi + 1, gd - 1.3, 0.014), _p(gi + 1, gd + 1.3, 0.014), _p(gi, gd + 1.3, 0.014), Vector3.UP, white)
	for b in 8:
		var bi := t.idx_at(t.box_s(b))
		var col: Color = t.team_cols[b] if b < t.team_cols.size() and t.team_cols[b] != null else Color("7b7f87")
		for off: float in [-1.45, 1.3]:
			var d0 := (Track.BOX_D + off) * ps
			var d1 := (Track.BOX_D + off + 0.15) * ps
			pt.quad(_p(bi - 2, d0, 0.014), _p(bi + 2, d0, 0.014), _p(bi + 2, d1, 0.014), _p(bi - 2, d1, 0.014), Vector3.UP, col)
	_add(pt, mats.flat)
	# kerbs: raised red and white blocks
	var kb := MB.new()
	for side: int in [1, 2]:
		var sg := -1.0 if side == 1 else 1.0
		for i in n:
			if t.kerb_in[i] & side:
				var col := Color("d8352f") if (i / 2) % 2 == 0 else Color("f3f3f1")
				var j := t.wrap_i(i + 1)
				var a0 := _p(i, sg * (Track.HW - 0.3), 0.012)
				var a1 := _p(i, sg * (Track.HW + 1.2), 0.07)
				var a2 := _p(i, sg * (Track.HW + 1.45), -0.01)
				var b0 := _p(j, sg * (Track.HW - 0.3), 0.012)
				var b1 := _p(j, sg * (Track.HW + 1.2), 0.07)
				var b2 := _p(j, sg * (Track.HW + 1.45), -0.01)
				kb.face(a0, b0, b1, a1, col, Vector3.UP)
				kb.face(a1, b1, b2, a2, col.darkened(0.15), Vector3.UP)
	_add(kb, mats.flat)


# --- barriers -------------------------------------------------------------------

func _walls() -> void:
	var mb := MB.new()
	var n := t.n
	for side: int in [-1, 1]:
		for i in n:
			var j := t.wrap_i(i + 1)
			var si := i * Track.STEP
			var sj := j * Track.STEP
			var wi := t.wall(i, side, si)
			var wj := t.wall(j, side, sj)
			if absf(wi - wj) > 3.0:
				continue
			var hi := 1.05
			var corner := (t.gravel[i] & (2 if side > 0 else 1)) != 0
			var face_col := Color("d9dade")
			var top_col := Color("c4c6cb")
			if corner:
				# tyre wall with a blue belt
				face_col = Color("2f6fd0") if (i / 2) % 2 == 0 else Color("e9ecf2")
				top_col = Color("26282d")
			var a := _p(i, side * wi, -0.2)
			var b := _p(j, side * wj, -0.2)
			var a2 := _p(i, side * wi, hi)
			var b2 := _p(j, side * wj, hi)
			var a3 := _p(i, side * (wi + 0.55), hi)
			var b3 := _p(j, side * (wj + 0.55), hi)
			var a4 := _p(i, side * (wi + 0.55), -0.3)
			var b4 := _p(j, side * (wj + 0.55), -0.3)
			var inward := Vector3(-t.nrm[i].x * side, 0.0, -t.nrm[i].y * side)
			mb.face(a, b, b2, a2, face_col, inward)
			mb.face(a2, b2, b3, a3, top_col, Vector3.UP)
			mb.face(a3, b3, b4, a4, face_col.darkened(0.2), -inward)
	# pit wall between the track and the pit lane
	var ps := float(t.pit_side)
	var i0 := t.idx_at(Track.PIT_IN1)
	var cnt := int((Track.PIT_OUT0 - Track.PIT_IN1) / Track.STEP)
	for k in cnt:
		var i := t.wrap_i(i0 + k)
		var j := t.wrap_i(i0 + k + 1)
		var col := Color("e6e6e2") if (k / 6) % 2 == 0 else Color("2d3138")
		var a := _p(i, (Track.PIT_WALL - 0.35) * ps, 0.0)
		var b := _p(j, (Track.PIT_WALL - 0.35) * ps, 0.0)
		var a2 := _p(i, (Track.PIT_WALL - 0.35) * ps, 1.1)
		var b2 := _p(j, (Track.PIT_WALL - 0.35) * ps, 1.1)
		var a3 := _p(i, (Track.PIT_WALL + 0.35) * ps, 1.1)
		var b3 := _p(j, (Track.PIT_WALL + 0.35) * ps, 1.1)
		var a4 := _p(i, (Track.PIT_WALL + 0.35) * ps, 0.0)
		var b4 := _p(j, (Track.PIT_WALL + 0.35) * ps, 0.0)
		mb.face(a, b, b2, a2, col, Vector3(-t.nrm[i].x * ps, 0, -t.nrm[i].y * ps))
		mb.face(a2, b2, b3, a3, Color("cfd2d6"), Vector3.UP)
		mb.face(a3, b3, b4, a4, col, Vector3(t.nrm[i].x * ps, 0, t.nrm[i].y * ps))
	_add(mb, mats.flat, shadows)


# --- pit buildings ----------------------------------------------------------------

func _frame(s: float, side: float) -> Array:
	## Origin on the centreline at s, tangent and outward normal (3D, flat).
	var tt := t.dir_at(s)
	var nn := Vector2(-tt.y, tt.x) * side
	return [Vector3(tt.x, 0, tt.y), Vector3(nn.x, 0, nn.y)]


func _pit() -> void:
	var mb := MB.new()
	var ps := float(t.pit_side)
	var s0 := Track.BOX0 - 26.0
	var s1 := t.box_s(7) + 26.0
	var steps := int((s1 - s0) / 4.0)
	var d0 := Track.GARAGE
	var d1 := Track.GARAGE + 15.0
	var hgt := 7.5
	var wall_col := Color("dfe2e6")
	var roof_col := Color("b9bec6")
	for k in steps:
		var sa := s0 + k * 4.0
		var sb := sa + 4.0
		var ia := t.idx_at(sa)
		var ib := t.idx_at(sb)
		var fa := _p(ia, d0 * ps, -0.2)
		var fb := _p(ib, d0 * ps, -0.2)
		var ta := _p(ia, d0 * ps, hgt)
		var tb := _p(ib, d0 * ps, hgt)
		var ra := _p(ia, d1 * ps, hgt)
		var rb := _p(ib, d1 * ps, hgt)
		var ba := _p(ia, d1 * ps, -0.2)
		var bb := _p(ib, d1 * ps, -0.2)
		var toward := Vector3(-t.nrm[ia].x * ps, 0, -t.nrm[ia].y * ps)
		# garages are open: only the lintel above a door
		var door := false
		for b in 8:
			if absf(sa + 2.0 - t.box_s(b)) < 5.0:
				door = true
		if door:
			mb.face(_p(ia, d0 * ps, 4.8), _p(ib, d0 * ps, 4.8), tb, ta, wall_col, toward)
		else:
			mb.face(fa, fb, tb, ta, wall_col, toward)
		mb.face(ta, tb, rb, ra, roof_col, Vector3.UP)
		mb.face(ba, bb, rb, ra, wall_col.darkened(0.15), -toward)
	# end walls
	for se: float in [s0, s0 + steps * 4.0]:
		var ie := t.idx_at(se)
		mb.face(_p(ie, d0 * ps, -0.2), _p(ie, d1 * ps, -0.2), _p(ie, d1 * ps, hgt), _p(ie, d0 * ps, hgt), wall_col.darkened(0.08))
	# garage doors, team colours, mechanics
	var people: Array = []
	for b in 8:
		var bs := t.box_s(b)
		var col: Color = t.team_cols[b] if b < t.team_cols.size() and t.team_cols[b] != null else Color("7b7f87")
		# the door spans whole 4 m steps of the facade
		var e0 := s0 + 4.0 * floorf((bs - 5.0 - s0 + 2.0) / 4.0)
		var e1 := e0 + 12.0
		var ia := t.idx_at(e0)
		var ib := t.idx_at(e1)
		var dd := d0 * ps
		var di := (d0 + 9.0) * ps
		# inside: floor, back wall in the team colour, side walls, ceiling, tyres
		mb.face(_p(ia, dd, 0.02), _p(ib, dd, 0.02), _p(ib, di, 0.02), _p(ia, di, 0.02), Color("6b7078"), Vector3.UP)
		mb.face(_p(ia, di, 0.0), _p(ib, di, 0.0), _p(ib, di, 4.8), _p(ia, di, 4.8), col.darkened(0.45))
		for ie in [ia, ib]:
			mb.face(_p(ie, dd, 0.0), _p(ie, di, 0.0), _p(ie, di, 4.8), _p(ie, dd, 4.8), Color("4a4f57"))
		mb.face(_p(ia, dd, 4.8), _p(ib, dd, 4.8), _p(ib, di, 4.8), _p(ia, di, 4.8), Color("2d3036"), -Vector3.UP)
		for q in 4:
			var tc := _p(t.idx_at(bs - 3.6 + q * 2.4), (d0 + 7.6) * ps, 0.0)
			for h2 in 2:
				mb.cylinder(tc + Vector3(0, 0.2 + h2 * 0.4, 0), Vector3.UP, 0.34, 0.36, 10, Color("1b1c1f"), Color("2c2e33"))
		var dd2 := (d0 - 0.08) * ps
		mb.face(_p(ia, dd2, 5.1), _p(ib, dd2, 5.1), _p(ib, dd2, 6.6), _p(ia, dd2, 6.6), col)
		for edge: float in [e0, e1 - 0.6]:
			var ie := t.idx_at(edge)
			var ie2 := t.idx_at(edge + 0.6)
			mb.face(_p(ie, dd2, 0.0), _p(ie2, dd2, 0.0), _p(ie2, dd2, 5.1), _p(ie, dd2, 5.1), col.darkened(0.25))
		var nm: String = t.team_names[b] if b < t.team_names.size() and t.team_names[b] != null else ""
		if nm != "":
			var lb := Label3D.new()
			lb.text = nm.to_upper()
			lb.font = UI.font("bc-800")
			lb.font_size = 64
			lb.pixel_size = 0.016
			lb.outline_size = 0
			lb.modulate = Color.WHITE if col.get_luminance() < 0.55 else Color("15171b")
			var fr := _frame(bs, ps)
			var base := _p(t.idx_at(bs), (d0 - 0.15) * ps, 5.85)
			lb.position = base
			# readable from the pit lane
			lb.basis = Basis.looking_at(fr[1], Vector3.UP)
			add_child(lb)
		for q in 4:
			var mp := _p(t.idx_at(bs - 4.5 + q * 3.0), (Track.GARAGE - 1.2) * ps, 0.0)
			people.append([mp, col])
	# guests on the roof, behind a railing
	for k in steps:
		var sa := s0 + k * 4.0
		var ia := t.idx_at(sa)
		var ib := t.idx_at(sa + 4.0)
		var r0 := _p(ia, (d0 + 0.5) * ps, hgt)
		var r1 := _p(ib, (d0 + 0.5) * ps, hgt)
		mb.face(r0, r1, r1 + Vector3(0, 1.0, 0), r0 + Vector3(0, 1.0, 0), Color(0.75, 0.85, 0.95), Vector3(-t.nrm[ia].x * ps, 0, -t.nrm[ia].y * ps))
		for q in 4:
			if rng.randf() < 0.3:
				continue
			var pp := _p(t.idx_at(sa + q + rng.randf()), (d0 + rng.randf_range(1.2, 4.5)) * ps, hgt)
			people.append([pp, Color.from_hsv(rng.randf(), rng.randf_range(0.2, 0.6), rng.randf_range(0.75, 1.0))])
	_add(mb, mats.tall, shadows)
	# the race control tower
	var tw := MB.new()
	var st := s0 + steps * 4.0 + 16.0
	var it := t.idx_at(st)
	var fr2 := _frame(st, ps)
	var c := _p(it, (d0 + 7.0) * ps, 0.0)
	var tx: Vector3 = fr2[0]
	var tn: Vector3 = fr2[1]
	var corners := [c - tx * 7 - tn * 6, c + tx * 7 - tn * 6, c + tx * 7 + tn * 6, c - tx * 7 + tn * 6]
	var lo: Array = []
	var hi: Array = []
	for v: Vector3 in corners:
		lo.append(v + Vector3(0, -0.2, 0))
		hi.append(v + Vector3(0, 11.0, 0))
	tw.block(lo + hi, Color("e9ecef"), Color("aeb4bc"))
	var band: Array = []
	for v: Vector3 in corners:
		band.append(v + Vector3(0, 7.0, 0) + (v - c).normalized() * 0.08)
	var band2: Array = []
	for v: Vector3 in corners:
		band2.append(v + Vector3(0, 9.8, 0) + (v - c).normalized() * 0.08)
	tw.block(band + band2, Color("26323f"), Color("26323f"))
	_add(tw, mats.tall, shadows)
	_people(people)


static var _person: ArrayMesh


## A little person (body in the instance colour, a head), 1.6 m.
static func person_mesh() -> ArrayMesh:
	if _person == null:
		var mb := MB.new()
		mb.box(Vector3(-0.22, 0.0, -0.16), Vector3(0.22, 1.15, 0.16), Color.WHITE)
		mb.blob(Vector3(0, 1.38, 0), Vector3(0.17, 0.19, 0.17), 6, 3, Color("f1d1b0"))
		_person = mb.mesh()
	return _person


## Little people: a body and a head, coloured by team or at random.
func _people(list: Array) -> void:
	var items: Array = []
	for it: Array in list:
		items.append([Transform3D(Basis(Vector3.UP, rng.randf_range(-PI, PI)), it[0]), it[1]])
	_scatter(TrackView.person_mesh(), items, mats.tall, false)


func _people_mat() -> Material:
	return mats.tall


## The point (your car) that buildings and trees must not hide.
func set_focus(p: Vector3) -> void:
	(mats.tall as ShaderMaterial).set_shader_parameter("focus", p)


# --- grandstands ----------------------------------------------------------------

func _stands() -> void:
	# by the pit entry and exit, behind the pit lane
	var ps0 := float(t.pit_side)
	var spots: Array = [[Track.PIT_IN0 + 30.0, ps0], [Track.PIT_OUT1 - 30.0, ps0]]
	var last := -9999
	var picked := 0
	for i in range(0, t.n, 3):
		if absf(t.curv[i]) > 1.0 / 45.0 and i - last > 110 and picked < 5:
			var ss := t.s_signed(i * Track.STEP)
			if ss > -320.0 and ss < 320.0:
				continue
			# outside of the corner, and only where the crowd faces the camera
			var sd := -1.0 if t.curv[i] > 0.0 else 1.0
			if (t.nrm[i] * sd).dot(toward_cam) > -0.25:
				continue
			spots.append([i * Track.STEP, sd])
			last = i
			picked += 1
	var mb := MB.new()
	var crowd: Array = []
	var ps := float(t.pit_side)
	for sp in spots:
		var s: float = sp[0]
		var side: float = sp[1]
		var i := t.idx_at(s)
		var wd := t.wall(i, int(side), s) + 4.0
		var fr := _frame(s, side)
		var tx: Vector3 = fr[0]
		var tn: Vector3 = fr[1]
		var base := _p(i, wd * side, 0.0)
		var y0 := ground_h(base.x, base.z) - 0.3
		base.y = y0
		_stand_spots.append(Vector2(base.x, base.z))
		var hl := 24.0
		for tier in 7:
			var dn := tier * 1.9
			var top := 1.0 + tier * 0.85
			var a := base - tx * hl + tn * dn
			var b := base + tx * hl + tn * dn
			var pts := [a, b, b + tn * 1.9, a + tn * 1.9]
			var lo: Array = []
			var hi: Array = []
			for v: Vector3 in pts:
				lo.append(Vector3(v.x, y0, v.z))
				hi.append(Vector3(v.x, y0 + top, v.z))
			mb.block(lo + hi, Color("7d8693"), Color("3f6fb3") if tier % 2 == 0 else Color("3a66a6"))
			for k in 52:
				if rng.randf() < 0.1:
					continue
				var pp := a + tx * (0.6 + k * 0.92) + tn * 0.9
				pp.y = y0 + top
				var pc := Color.from_hsv(rng.randf(), rng.randf_range(0.08, 0.45), rng.randf_range(0.55, 0.95))
				if rng.randf() < 0.18:
					pc = Color(Data.TEAM_COLORS[rng.randi() % Data.TEAM_COLORS.size()])
				crowd.append([pp, pc])
		# back wall with a sponsor stripe
		var back := 7 * 1.9
		var bw: Array = []
		var bt: Array = []
		for v: Vector3 in [base - tx * hl + tn * back, base + tx * hl + tn * back, base + tx * hl + tn * (back + 0.6), base - tx * hl + tn * (back + 0.6)]:
			bw.append(Vector3(v.x, y0, v.z))
			bt.append(Vector3(v.x, y0 + 7.6, v.z))
		mb.block(bw + bt, Color("5d6573"), Color("e9edf2"))
		for sd: float in [-1.0, 1.0]:
			var e0 := base + tx * hl * sd
			var sw: Array = []
			var st: Array = []
			for v: Vector3 in [e0, e0 + tx * 0.6 * sd, e0 + tx * 0.6 * sd + tn * (back + 0.6), e0 + tn * (back + 0.6)]:
				sw.append(Vector3(v.x, y0, v.z))
				st.append(Vector3(v.x, y0 + 7.6, v.z))
			mb.block(sw + st, Color("5d6573"), Color("e9edf2"))
	_add(mb, mats.tall, shadows)
	_people(crowd)


# --- trees, houses ----------------------------------------------------------------

func _tree_mesh(kind: String) -> ArrayMesh:
	var mb := MB.new()
	var trunk := Color("6b4f3a")
	var tc := Color(t.theme.tree)
	var tc2 := Color(t.theme.tree2)
	match kind:
		"pine":
			mb.cylinder(Vector3(0, 0.9, 0), Vector3.UP, 0.22, 1.8, 5, trunk, Color(0, 0, 0, 0), false)
			for k in 3:
				var r := 2.4 - k * 0.6
				var y := 1.6 + k * 1.7
				var apex := Vector3(0, y + 2.6, 0)
				for q in 7:
					var a0 := TAU * q / 7.0
					var a1 := TAU * (q + 1) / 7.0
					var p0 := Vector3(cos(a0) * r, y, sin(a0) * r)
					var p1 := Vector3(cos(a1) * r, y, sin(a1) * r)
					var nn := ((p0 + p1) * 0.5).normalized() + Vector3(0, 0.6, 0)
					mb.tri(p0, p1, apex, nn.normalized(), tc.lerp(tc2, k * 0.4))
		"shrub":
			mb.blob(Vector3(0, 0.7, 0), Vector3(1.4, 0.9, 1.4), 7, 3, tc.darkened(0.1), tc2)
		"palm":
			mb.cylinder(Vector3(0, 3.0, 0), Vector3.UP, 0.22, 6.0, 6, Color("8a6a48"))
			var frond := tc2.lightened(0.15)
			for q in 7:
				var a := TAU * q / 7.0 + 0.3
				var d := Vector3(cos(a), 0, sin(a))
				var side := d.cross(Vector3.UP).normalized() * 0.5
				var tip := Vector3(0, 5.0, 0) + d * 3.3
				var mid := Vector3(0, 6.05, 0) + d * 1.6 + Vector3(0, 0.1, 0)
				# a folded leaf: two halves, one catches more light
				mb.face(Vector3(0, 6.1, 0), mid + side, tip, mid, frond, Vector3.UP + side)
				mb.face(Vector3(0, 6.1, 0), mid, tip, mid - side, frond.darkened(0.12), Vector3.UP - side)
		_:
			mb.cylinder(Vector3(0, 1.1, 0), Vector3.UP, 0.26, 2.2, 5, trunk, Color(0, 0, 0, 0), false)
			mb.blob(Vector3(0, 3.6, 0), Vector3(2.5, 2.3, 2.5), 7, 4, tc.darkened(0.12), tc2)
	return mb.mesh()


func _trees() -> void:
	var theme_name: String = t.info.get("theme", "park")
	var kinds := {"park": ["round"], "forest": ["pine", "pine", "round"], "desert": ["shrub", "shrub", "palm"],
		"coast": ["round", "palm"], "blossom": ["round"]}
	var ks: Array = kinds.get(theme_name, ["round"])
	var count: int = t.theme.trees
	var big := t.bounds.grow(400.0)
	var by_kind := {}
	for k in ks:
		by_kind[k] = []
	var tries := 0
	var placed := 0
	var start := t.pts[0]
	while placed < count and tries < count * 10:
		tries += 1
		var p := Vector2.ZERO
		if rng.randf() < 0.7:
			# most trees within sight of the track
			var ti := rng.randi() % t.n
			var side := -1.0 if rng.randf() < 0.5 else 1.0
			p = t.pts[ti] + t.nrm[ti] * side * (t.wall(ti, int(side), ti * Track.STEP) + rng.randf_range(14.0, 150.0))
		else:
			p = Vector2(rng.randf_range(big.position.x, big.end.x), rng.randf_range(big.position.y, big.end.y))
		var dd := t.dist_to_track(p)
		if dd < 34.0:
			continue
		if p.distance_to(start) < 280.0:
			continue
		var near_stand := false
		for sp: Vector2 in _stand_spots:
			if p.distance_to(sp) < 42.0:
				near_stand = true
				break
		if near_stand:
			continue
		var kind: String = ks[rng.randi() % ks.size()]
		by_kind[kind].append(p)
		placed += 1
		# trees grow in groups
		if rng.randf() < 0.55 and placed < count:
			var q := p + Vector2(rng.randf_range(-9, 9), rng.randf_range(-9, 9))
			if t.dist_to_track(q) > 34.0:
				by_kind[kind].append(q)
				placed += 1
	for kind: String in by_kind:
		var list: Array = by_kind[kind]
		if list.is_empty():
			continue
		var items: Array = []
		for p: Vector2 in list:
			var sc := rng.randf_range(0.75, 1.45)
			var tr := Transform3D(Basis(Vector3.UP, rng.randf_range(0, TAU)).scaled(Vector3(sc, sc * rng.randf_range(0.9, 1.15), sc)), Vector3(p.x, ground_h(p.x, p.y) - 0.2, p.y))
			var v := rng.randf_range(0.82, 1.08)
			items.append([tr, Color(v, v * rng.randf_range(0.97, 1.03), v)])
		_scatter(_tree_mesh(kind), items, mats.tall, shadows)


func _houses() -> void:
	var mb := MB.new()
	var cols := [Color("f0d9b5"), Color("e8c07d"), Color("e9a070"), Color("f4ecdf"), Color("dca88a"), Color("f2c99a"), Color("d9cdb8"), Color("c9d6d8")]
	var tiles := [Color("c8643c"), Color("b95a38"), Color("d27447")]
	var flats := [Color("b9b7b2"), Color("a9aeb4"), Color("c7c2b8")]
	var glass := Color("3b4a5c")
	for side: int in [-1, 1]:
		var s := 0.0
		while s < t.length:
			var depth := rng.randf_range(14.0, 24.0)
			var wide := rng.randf_range(11.0, 20.0)
			var i := t.idx_at(s)
			var ss := t.s_signed(s)
			if side == t.pit_side and ss > Track.PIT_IN0 - 80.0 and ss < Track.PIT_OUT1 + 80.0:
				s += 30.0
				continue
			var wd := t.wall(i, side, s) + 3.0
			var c2 := t.point_at(s, (wd + depth * 0.5) * side)
			var tt := t.dir_at(s)
			var nn := Vector2(-tt.y, tt.x)
			# between the camera and the track: keep it low so the road shows
			var low := (t.nrm[i] * float(side)).dot(toward_cam) > 0.2
			var cs := [c2 - tt * wide * 0.5 - nn * depth * 0.5, c2 + tt * wide * 0.5 - nn * depth * 0.5,
				c2 + tt * wide * 0.5 + nn * depth * 0.5, c2 - tt * wide * 0.5 + nn * depth * 0.5]
			var ok := true
			for q: Vector2 in cs:
				if t.dist_to_track(q) < Track.HW + 4.5:
					ok = false
			if ok:
				var y0 := ground_h(c2.x, c2.y) - 0.3
				var floors := rng.randi_range(1, 1) if low else rng.randi_range(2, 6)
				var hh := floors * 3.2 + 0.6
				var col: Color = cols[rng.randi() % cols.size()]
				var pitched := low or rng.randf() < 0.55
				var lo: Array = []
				var hi: Array = []
				for q: Vector2 in cs:
					lo.append(Vector3(q.x, y0, q.y))
					hi.append(Vector3(q.x, y0 + hh, q.y))
				var roof: Color = tiles[rng.randi() % tiles.size()] if pitched else flats[rng.randi() % flats.size()]
				mb.block(lo + hi, col, roof)
				var cen := Vector3(c2.x, y0 + hh, c2.y)
				if pitched:
					# a tiled roof, ridge along the long side
					var along: Vector2 = tt if wide >= depth else nn
					var across: Vector2 = nn if wide >= depth else tt
					var half_a := (wide if wide >= depth else depth) * 0.5 + 0.4
					var half_c := (depth if wide >= depth else wide) * 0.5 + 0.4
					var rise := minf(half_c * 0.45, 2.6 if low else 3.6)
					var a3 := Vector3(along.x, 0, along.y)
					var c3 := Vector3(across.x, 0, across.y)
					var r0 := cen - a3 * half_a + Vector3(0, rise, 0)
					var r1 := cen + a3 * half_a + Vector3(0, rise, 0)
					for sg: float in [-1.0, 1.0]:
						var e0 := cen - a3 * half_a + c3 * half_c * sg - Vector3(0, 0.2, 0)
						var e1 := cen + a3 * half_a + c3 * half_c * sg - Vector3(0, 0.2, 0)
						mb.face(e0, e1, r1, r0, roof if sg > 0.0 else roof.darkened(0.12), c3 * sg + Vector3(0, 1, 0))
					for sg: float in [-1.0, 1.0]:
						var g := cen + a3 * (half_a - 0.4) * sg
						mb.tri(g - c3 * (half_c - 0.4), g + c3 * (half_c - 0.4), g + Vector3(0, rise - 0.15, 0), a3 * sg, col)
				else:
					# flat roof: a lighter edge and a few boxes on top
					for k in rng.randi_range(1, 3):
						var off := Vector3(rng.randf_range(-0.3, 0.3) * wide, 0, rng.randf_range(-0.3, 0.3) * depth)
						var sz := Vector3(rng.randf_range(1.5, 3.5), rng.randf_range(0.8, 1.6), rng.randf_range(1.5, 3.0))
						mb.box(cen + off - Vector3(sz.x, 0, sz.z) * 0.5, cen + off + Vector3(sz.x * 0.5, sz.y, sz.z * 0.5), Color("d8d8d4"), Color("ecebe7"))
				# windows on the sides you can see
				for e in 4:
					var qa: Vector2 = cs[e]
					var qb: Vector2 = cs[(e + 1) % 4]
					var fn := (qa + qb) * 0.5 - c2
					if fn.normalized().dot(toward_cam) < -0.3:
						continue
					var outv := Vector3(fn.x, 0, fn.y).normalized()
					var len := qa.distance_to(qb)
					var wn := int(len / 3.0)
					var dir := (qb - qa) / len
					for f in floors:
						for w in wn:
							var x0 := (len - wn * 3.0) * 0.5 + w * 3.0 + 0.9
							var p0 := qa + dir * x0
							var p1 := qa + dir * (x0 + 1.2)
							var yb := y0 + f * 3.2 + 1.2
							var o := outv * 0.04
							mb.face(Vector3(p0.x, yb, p0.y) + o, Vector3(p1.x, yb, p1.y) + o, Vector3(p1.x, yb + 1.4, p1.y) + o, Vector3(p0.x, yb + 1.4, p0.y) + o, glass, outv)
			s += wide + rng.randf_range(1.0, 4.0)
	_add(mb, mats.tall, shadows)


# --- start gantry and boards --------------------------------------------------------

func _gantry() -> void:
	var mb := MB.new()
	var s := 6.0
	var i := t.idx_at(s)
	var fr := _frame(s, 1.0)
	var tx: Vector3 = fr[0]
	for d: float in [-Track.HW - 2.2, Track.HW + 2.2]:
		var c := _p(i, d, 0.0)
		mb.box(c + Vector3(-0.3, -0.3, -0.3), c + Vector3(0.3, 7.0, 0.3), Color("2b2e34"))
	var a := _p(i, -Track.HW - 2.6, 6.0)
	var b := _p(i, Track.HW + 2.6, 6.0)
	mb.block([a - tx * 0.6, b - tx * 0.6, b + tx * 0.6, a + tx * 0.6,
		a - tx * 0.6 + Vector3(0, 1.0, 0), b - tx * 0.6 + Vector3(0, 1.0, 0), b + tx * 0.6 + Vector3(0, 1.0, 0), a + tx * 0.6 + Vector3(0, 1.0, 0)], Color("1d2025"))
	_add(mb, mats.tall, shadows)
	var bulb := SphereMesh.new()
	bulb.radius = 0.42
	bulb.height = 0.84
	bulb.radial_segments = 10
	bulb.rings = 5
	for k in 5:
		var mi := MeshInstance3D.new()
		mi.mesh = bulb
		mi.position = _p(i, -3.2 + k * 1.6, 7.25)
		mi.material_override = mats.lamp_off
		add_child(mi)
		lamps.append(mi)


func set_lights(k: int) -> void:
	if k == _lights:
		return
	_lights = k
	for q in lamps.size():
		var m: Material = mats.lamp_off
		if k == -1:
			m = mats.lamp_green
		elif k > q:
			m = mats.lamp_red
		lamps[q].material_override = m


func _boards() -> void:
	## Sponsor boards behind the wall where they face the camera, and big
	## sponsor names painted on the run-off.
	var mb := MB.new()
	var labels := 0
	var s := 40.0
	var city: bool = t.info.get("theme", "") == "city"
	while s < t.length - 40.0 and labels < 30:
		var i := t.idx_at(s)
		var straight := true
		for o in range(-8, 9, 4):
			if absf(t.curv[t.wrap_i(i + o)]) > 1.0 / 400.0:
				straight = false
		var ss := t.s_signed(s)
		if not straight or (ss > Track.PIT_IN0 - 30.0 and ss < Track.PIT_OUT1 + 30.0):
			s += 30.0
			continue
		var k := rng.randi() % Data.SPONSORS.size()
		var col := Color(Data.SPONSOR_COLORS[k % Data.SPONSOR_COLORS.size()])
		var far_side := -1 if (t.nrm[i] * -1.0).dot(toward_cam) < (t.nrm[i]).dot(toward_cam) else 1
		var fr := _frame(s, float(far_side))
		var tx: Vector3 = fr[0]
		var tn: Vector3 = fr[1]
		if tn.dot(Vector3(toward_cam.x, 0, toward_cam.y)) < -0.3:
			var wd := t.wall(i, far_side, s) + 1.4
			var c := _p(i, wd * far_side, 0.0)
			var lo := c - tx * 7.0
			var hi := c + tx * 7.0
			mb.block([lo, hi, hi + tn * 0.3, lo + tn * 0.3, lo + Vector3(0, 2.4, 0), hi + Vector3(0, 2.4, 0), hi + tn * 0.3 + Vector3(0, 2.4, 0), lo + tn * 0.3 + Vector3(0, 2.4, 0)], col)
			var lb := Label3D.new()
			lb.text = Data.SPONSORS[k].to_upper()
			lb.font = UI.font("bc-800i")
			lb.font_size = 64
			lb.pixel_size = 0.018
			lb.modulate = Color("15171b") if col.get_luminance() > 0.55 else Color.WHITE
			lb.outline_size = 0
			lb.position = c + Vector3(0, 1.2, 0) - tn * 0.05
			lb.basis = Basis.looking_at(tn, Vector3.UP)
			add_child(lb)
			labels += 1
		if not city and rng.randf() < 0.6:
			# painted on the grass beside the track, readable from the camera
			var side := -1 if rng.randf() < 0.5 else 1
			var run := t.run_l[i] if side < 0 else t.run_r[i]
			if run > 10.0:
				var d := (Track.HW + run * 0.5) * side
				var lb2 := Label3D.new()
				lb2.text = Data.SPONSORS[(k + 3) % Data.SPONSORS.size()].to_upper()
				lb2.font = UI.font("bc-800i")
				lb2.font_size = 128
				lb2.pixel_size = 0.03
				lb2.outline_size = 0
				lb2.modulate = Color(1, 1, 1, 0.55)
				lb2.position = _p(i, d, 0.05)
				# lie flat, text along the screen; turned to follow the track a little
				var ang := yaw
				lb2.basis = Basis(Vector3.UP, ang) * Basis(Vector3.RIGHT, -PI * 0.5)
				lb2.shaded = false
				lb2.double_sided = true
				add_child(lb2)
				labels += 1
		s += rng.randf_range(70.0, 140.0)
	_add(mb, mats.flat, shadows)
