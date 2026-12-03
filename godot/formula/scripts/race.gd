class_name Race
extends Node3D
## One session on a circuit: qualifying (just you, flying laps) or a race
## (start lights, laps, pit stops, timing, classification). Steps at a fixed
## 60 Hz. The HUD reads this node; events go out through `events`.
## Physics runs on the ground plane (x, y); the 3D world maps it to (x, z)
## with heights from the track. Without a display nothing is drawn.

signal ended(result: Dictionary)

enum { QUALI, RACE, ATTRACT }
enum { GRID, GO, DONE }

const DT := 1.0 / 60.0
const CP := 50.0

var mode := RACE
var track: Track
var cars: Array = []
var player: Car
var laps := 5
var time := 0.0          # race clock, from lights out
var clock := 0.0         # session clock
var phase := GRID
var light_t := 0.0
var lights_n := 0
var go_delay := 1.0
const PITCH := deg_to_rad(54.0)
const FOV := 42.0

var cam: Camera3D
var cam_dist := 120.0
var cam_pos := Vector2.ZERO   # ground point the camera looks at
var cam_h := 0.0
var cam_offset := Vector2.ZERO   # screen-space shift of the look point (metres; cover shots)
var shake := 0.0
var view: TrackView
var models: Array = []        # CarModel per car (same order as cars)
var puffs: Puffs
var streaks: Puffs
var crew_mm: MultiMeshInstance3D
var visual := true
var shadows := true
var yaw := 0.0                # camera heading: the pit garages are always at the top
var ncp := 0
var leader_done := -1.0
var order: Array = []
var paused := false
var bot := false
var settings := {}
var crew := {}           # team slot -> crew level
var events: Array = []
var skids: Skids
var tags: Tags
var guide: LineGuide
var _fx_t := 0.0
var acc := 0.0
var ended_sent := false
var end_t := -1.0
var fastest_stop := 99.0
var fastest_stop_car: Car = null
var ext := {"steer": 0.0, "gas": 0.0, "brake": 0.0}
var quali_laps := 2
var quali_times: Array = []
var pit_minigame := false
var follow: Car
var rng := RandomNumberGenerator.new()
var _focus_t := 0.0
var zoom_mul := 1.0
var autodrive := false   # tests: the AI drives your car but your pit stops are yours
var stops := true        # false: a race without pit stops (the guide's first races)


func setup(track_data: Dictionary, entries: Array, opts: Dictionary) -> void:
	mode = opts.get("mode", RACE)
	laps = int(opts.get("laps", 5))
	stops = bool(opts.get("stops", true))
	settings = opts.get("settings", {})
	bot = bool(opts.get("bot", false))
	rng.seed = int(opts.get("seed", 1))
	zoom_mul = {"near": 1.2, "normal": 1.0, "far": 0.8}.get(str(settings.get("zoom", "normal")), 1.0)
	visual = DisplayServer.get_name() != "headless" and not bool(opts.get("no_visual", false))
	shadows = str(settings.get("graphics", "high")) == "high"
	track = Track.new()
	var cols: Array = []
	var names: Array = []
	cols.resize(8)
	names.resize(8)
	for e in entries:
		cols[e.team] = e.col
		names[e.team] = e.team_name
	for k in 8:
		if cols[k] == null:
			cols[k] = Color("6b7079")
	track.team_cols = cols
	track.team_names = names
	add_child(track)
	track.build(track_data)
	var up := track.nrm[track.idx_at(track.box_s(3))] * float(track.pit_side)
	yaw = atan2(-up.x, -up.y)
	if visual:
		view = TrackView.new()
		add_child(view)
		view.build(track, {"shadows": shadows, "yaw": yaw})
		skids = Skids.new()
		skids.race = self
		add_child(skids)
		puffs = Puffs.new()
		puffs.setup(false, 220)
		add_child(puffs)
		streaks = Puffs.new()
		streaks.setup(true, 90)
		add_child(streaks)
		crew_mm = MultiMeshInstance3D.new()
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.use_colors = true
		mm.mesh = TrackView.person_mesh()
		mm.instance_count = 7 * 8
		mm.visible_instance_count = 0
		crew_mm.multimesh = mm
		crew_mm.material_override = view.mats.tall
		add_child(crew_mm)
	ncp = int(track.length / CP)
	for e in entries:
		_add_car(e)
	if visual and player != null and not bot and mode != ATTRACT and str(settings.get("line", "full")) != "off":
		guide = LineGuide.new()
		guide.race = self
		guide.only_brake = str(settings.get("line", "full")) == "brake"
		add_child(guide)
		guide.rebuild()
	if visual:
		tags = Tags.new()
		tags.race = self
		add_child(tags)
	cam = Camera3D.new()
	cam.fov = FOV
	cam.near = 4.0
	cam.far = 1500.0
	add_child(cam)
	cam.current = true
	follow = player if player != null else (cars[0] if cars.size() > 0 else null)
	if follow:
		cam_pos = follow.position
		cam_h = track.height_at(follow.s)
	cam_dist = _cam_target_dist(0.0)
	order = cars.duplicate()
	if mode == QUALI:
		phase = GO
		for c: Car in cars:
			c.frozen = false
			var v := c.ai.target_speed(c.s, 0.0) * 0.92
			c.vel = Vector2.from_angle(c.heading) * v
	elif mode == ATTRACT:
		phase = GO
		laps = 999
		for c: Car in cars:
			c.frozen = false
			c.launch = 0.0
	go_delay = rng.randf_range(0.4, 1.6)
	_order()
	# put the camera and the cars in place now: a card may pause the race
	# before its first frame
	if visual and follow:
		var v := follow.vel * 0.42
		cam_pos = follow.position + v
		cam_h = follow.height
		_draw_world(0.0)


func _add_car(e: Dictionary) -> void:
	var c := Car.new()
	c.team = e.team
	c.col = e.col
	c.col2 = e.col2
	c.helmet = e.get("helmet", e.col2)
	c.driver = e.name
	c.code = e.code
	c.team_name = e.team_name
	c.driver_id = e.get("id", e.name)
	c.is_player = bool(e.get("is_player", false))
	c.is_mate = bool(e.get("is_mate", false))
	c.tyre = e.get("tyre", "M")
	c.used = {c.tyre: true}
	c.pit_next = e.get("plan_tyre", "H")
	c.setup(e.params)
	# a set lasts about 0.6 of the race, so everyone has to stop once;
	# without pit stops they last to the flag
	c.wear_k = 1.0 / (track.length * maxf(float(laps), 3.0) * (0.6 if stops else 2.2))
	if c.is_player and not bot:
		c.abs_on = bool(settings.get("abs", true))
		c.tc_on = bool(settings.get("tc", true))
		c.steer_help = bool(settings.get("steer", true))
	crew[c.team] = int(e.get("crew", 1))
	add_child(c)
	if visual:
		var m := CarModel.new()
		m.build(c.col, c.col2, c.helmet, c.tyre, shadows)
		add_child(m)
		models.append(m)
	var ai := DriverAI.new()
	var pace: float = e.get("pace", 0.95)
	ai.setup(c, track, pace, float(e.get("cons", 0.8)), rng.randi())
	ai.plan_lap = int(e.get("plan_lap", 2))
	ai.plan_tyre = e.get("plan_tyre", "H")
	c.ai = ai
	if c.is_player:
		player = c
	var g := int(e.get("grid", cars.size()))
	c.grid = g
	var s0 := -14.0 - g * 9.0
	var d0 := -2.8 if g % 2 == 0 else 2.8
	if mode == QUALI:
		s0 = -170.0
		d0 = track.line_at(s0)
	elif mode == ATTRACT:
		s0 = -float(g) * 60.0
		d0 = track.line_at(s0)
	c.place(track.point_at(s0, d0), track.dir_at(s0).angle())
	c.ti = track.nearest_global(c.position)
	c.s = fposmod(s0, track.length)
	c.d = d0
	c.height = track.height_at(c.s)
	c.dist = s0
	c.cp.resize((laps + 3) * ncp + 4)
	c.cp.fill(-1.0)
	c.launch = rng.randf_range(0.12, 0.38) * (1.4 - float(e.get("cons", 0.8)))
	cars.append(c)


# --- main loop ----------------------------------------------------------------

func _process(delta: float) -> void:
	if paused:
		return
	acc += minf(delta, 0.1)
	var steps := 0
	while acc >= DT and steps < 4:
		acc -= DT
		steps += 1
		step(DT)
	if visual:
		_draw_world(delta)


## Moves the 3D models, camera and effects to the physics state.
func _draw_world(delta: float) -> void:
	for k in models.size():
		(models[k] as CarModel).sync(cars[k], delta)
	view.set_lights(track.lights)
	_camera(delta)
	if follow:
		view.set_focus(car_point(follow, 0.8))
	_tow_fx(delta)
	puffs.tick(delta, cam)
	streaks.tick(delta, cam)
	_crew()
	tags.queue_redraw()


func step(dt: float) -> void:
	clock += dt
	if phase == GRID and mode == RACE:
		light_t += dt
		var want := mini(int(light_t / 0.9), 5)
		if light_t > 0.6 and want > lights_n:
			lights_n = want
			track.set_lights(lights_n)
			events.append({"kind": "light", "n": lights_n})
		if lights_n >= 5 and light_t > 5.0 * 0.9 + go_delay:
			phase = GO
			track.set_lights(-1)
			events.append({"kind": "go"})
			for c: Car in cars:
				c.frozen = false
				c.lap_start = 0.0
	if phase == GO:
		time += dt
		if mode == RACE and time > 4.0 and track.lights == -1:
			track.set_lights(0)
	for c: Car in cars:
		_controls(c, dt)
	for c: Car in cars:
		c.step(dt)
		if c.pit_state == 3:
			c.vel = Vector2.ZERO
	_collide()
	for c: Car in cars:
		_locate(c)
		_walls(c)
		_timing(c)
		_pit(c, dt)
		_skid(c, dt)
		_unstick(c, dt)
	_air(dt)
	_order()
	_check_end(dt)


func _controls(c: Car, dt: float) -> void:
	if c.frozen:
		# on the grid you can rev the engine
		c.throttle = maxf(Input.get_action_strength("gas"), ext.gas) if c.is_player and not bot and mode == RACE and InputMap.has_action("gas") else 0.0
		c.brake = 0.0
		return
	if c.pit_state >= 2:
		c.ai.drive_pit(dt, cars)
		return
	if c.is_player and not bot and not c.finished and mode != ATTRACT:
		if c.pit_state == 1 or autodrive:
			c.ai.drive(dt, cars)
			return
		_player_input(c, dt)
		return
	if c.launch > 0.0 and mode == RACE:
		c.launch -= dt
		c.throttle = 0.0
		c.brake = 0.0
		return
	c.ai.drive(dt, cars)
	if mode == RACE and not c.finished:
		_ai_pit_call(c)


func _player_input(c: Car, dt: float) -> void:
	var gas := maxf(Input.get_action_strength("gas"), ext.gas)
	var brk := maxf(Input.get_action_strength("brake"), ext.brake)
	var st := Input.get_axis("left", "right")
	if absf(ext.steer) > absf(st):
		st = ext.steer
	# the wheel follows the keys smoothly; tapping a key gives a partial turn
	c.steer = lerpf(c.steer, st, 1.0 - exp(-dt * 9.0))
	c.throttle = gas
	c.brake = brk


func _ai_pit_call(c: Car) -> void:
	if c.pit_state != 0 or c.pit_request or not stops:
		return
	var left := laps - c.laps
	if c.stops == 0 and c.laps >= c.ai.plan_lap and left >= 1:
		c.pit_request = true
		c.pit_next = c.ai.plan_tyre
	elif c.wear > 0.86 and left >= 2:
		c.pit_request = true
		c.pit_next = "H" if left > 2 else "S"
	elif c.stops == 0 and c.used.size() < 2 and left == 1:
		c.pit_request = true
		c.pit_next = "S" if c.tyre != "S" else "M"


# --- track position, walls, collisions -------------------------------------------

func _locate(c: Car) -> void:
	var i := track.nearest(c.position, c.ti)
	c.ti = i
	var rel := c.position - track.pts[i]
	var L := track.length
	var s_new := fposmod(i * Track.STEP + rel.dot(track.tng[i]), L)
	var ds := fposmod(s_new - c.s + L * 0.5, L) - L * 0.5
	c.s = s_new
	c.d = rel.dot(track.nrm[i])
	if not c.frozen:
		c.dist += ds
	c.surf = track.surface(c.s, i, c.d)
	# hills: height, slope along the nose, crests
	c.height = track.height_at(c.s)
	c.grade = track.slope_at(c.s) * Vector2.from_angle(c.heading).dot(track.tng[i])
	c.crest = track.vcurv_at(c.s)


## Slipstream: a car close behind another, in line with it, has less drag
## (the tow); very close behind in a corner the air is dirty (less grip).
func _air(dt: float) -> void:
	var n := cars.size()
	for a in n:
		var c: Car = cars[a]
		var tow := 0.0
		var dirt := 0.0
		if c.speed > 20.0 and c.pit_state < 2:
			var fwd := Vector2.from_angle(c.heading)
			for b in n:
				if b == a:
					continue
				var o: Car = cars[b]
				if o.pit_state >= 2 or o.speed < 20.0:
					continue
				var rel := o.position - c.position
				var ahead := rel.dot(fwd)
				if ahead < 3.0 or ahead > 45.0:
					continue
				var side := absf(rel.dot(Vector2(-fwd.y, fwd.x)))
				var width := 1.6 + ahead * 0.025
				if side > width:
					continue
				var k := (1.0 - side / width) * clampf((45.0 - ahead) / 30.0, 0.0, 1.0)
				tow = maxf(tow, k)
				if ahead < 18.0:
					dirt = maxf(dirt, (1.0 - side / width) * (1.0 - ahead / 18.0))
		c.draft = move_toward(c.draft, tow, dt * (3.0 if tow > c.draft else 1.5))
		c.dirty = move_toward(c.dirty, dirt, dt * 3.0)


func _walls(c: Car) -> void:
	var fwd := Vector2.from_angle(c.heading)
	var i := c.ti
	var ps := float(track.pit_side)
	var in_lane := c.pit_state >= 2
	for k: float in [-1.0, 1.0]:
		var cc := c.position + fwd * Car.CIRCLE * k
		var rel := cc - track.pts[i]
		var dc := rel.dot(track.nrm[i])
		var side := 1 if dc > 0.0 else -1
		var w := track.wall(i, side, c.s)
		var lim := w - Car.R
		var push := 0.0
		var nrm := track.nrm[i] * float(side)
		if absf(dc) > lim:
			push = absf(dc) - lim
		# the pit wall between the track and the pit lane
		if track.pit_wall_here(c.s):
			var dp := dc * ps
			if in_lane and dp < Track.PIT_WALL + Car.R:
				push = Track.PIT_WALL + Car.R - dp
				nrm = -track.nrm[i] * ps
			elif not in_lane and dp > Track.PIT_WALL - Car.R and dp < Track.PIT_WALL + 3.0:
				push = dp - (Track.PIT_WALL - Car.R)
				nrm = track.nrm[i] * ps
		if push > 0.0:
			c.position -= nrm * push
			var vn := c.vel.dot(nrm)
			if vn > 0.0:
				c.vel -= nrm * vn * 1.3
				c.vel *= 0.96
				c.omega *= 0.6
				c.bump = maxf(c.bump, vn)
				if c == follow:
					shake = maxf(shake, minf(vn * 0.06, 1.2))


func _collide() -> void:
	var n := cars.size()
	for a in n:
		var ca: Car = cars[a]
		for b in range(a + 1, n):
			var cb: Car = cars[b]
			if ca.position.distance_squared_to(cb.position) > 49.0:
				continue
			if ca.ghost > 0.0 or cb.ghost > 0.0:
				continue
			if (ca.pit_state >= 2) != (cb.pit_state >= 2):
				continue
			var fa := Vector2.from_angle(ca.heading) * Car.CIRCLE
			var fb := Vector2.from_angle(cb.heading) * Car.CIRCLE
			for ka: float in [-1.0, 1.0]:
				for kb: float in [-1.0, 1.0]:
					var pa := ca.position + fa * ka
					var pb := cb.position + fb * kb
					var dv := pb - pa
					var dd := dv.length()
					if dd < 2.0 * Car.R and dd > 0.001:
						var nn := dv / dd
						var depth := 2.0 * Car.R - dd
						ca.position -= nn * depth * 0.5
						cb.position += nn * depth * 0.5
						var vr := (cb.vel - ca.vel).dot(nn)
						if vr < 0.0:
							var j := -vr * 0.62
							ca.vel -= nn * j
							cb.vel += nn * j
							ca.omega += rng.randf_range(-0.6, 0.6) * minf(-vr, 6.0) * 0.12
							cb.omega += rng.randf_range(-0.6, 0.6) * minf(-vr, 6.0) * 0.12
							ca.bump = maxf(ca.bump, -vr)
							cb.bump = maxf(cb.bump, -vr)
							if ca == follow or cb == follow:
								shake = maxf(shake, minf(-vr * 0.08, 1.0))


## Cars that are stuck (in a jam, against a wall) pass through others for a
## while; AI cars that stay stuck are put back on the track.
func _unstick(c: Car, dt: float) -> void:
	c.ghost = maxf(c.ghost - dt, 0.0)
	if c.frozen or c.pit_state == 3 or c.finished and mode == RACE and c.speed < 1.0 and c != player:
		c.stuck_t = 0.0
		return
	if c.speed < 2.0 and phase == GO:
		c.stuck_t += dt
	else:
		c.stuck_t = maxf(c.stuck_t - dt * 2.0, 0.0)
	if c.stuck_t > 3.0 and c.ghost <= 0.0:
		c.ghost = 3.0
	if c.stuck_t > 9.0 and (c != player or bot):
		var s := c.s + 4.0
		var d := track.line_at(s)
		if c.pit_state >= 2:
			var pl := track.pit_lane_d(s)
			d = float(track.pit_side) * Track.FAST_D if track.pit_wall_here(s) else (pl if not is_nan(pl) else d)
		c.place(track.point_at(s, d), track.dir_at(s).angle())
		c.vel = Vector2.from_angle(c.heading) * 12.0
		c.ti = track.nearest(c.position, c.ti)
		c.ghost = 3.0
		c.stuck_t = 0.0


# --- timing -------------------------------------------------------------------

func _timing(c: Car) -> void:
	if c.frozen or phase != GO:
		return
	var L := track.length
	while c.cp_next < c.cp.size() and c.cp_next * CP <= c.dist:
		c.cp[c.cp_next] = time
		c.cp_next += 1
	var done := int(floor(c.dist / L))
	if mode == QUALI:
		if done >= 0 and c.laps == 0 and c.lap_start == 0.0 and done == 0:
			c.lap_start = clock
			c.laps = 0
			c.set_meta("timing", true)
		if c.has_meta("timing") and done > c.laps:
			c.laps = done
			var lt := clock - c.lap_start
			c.lap_start = clock
			c.last_lap = lt
			if c.best_lap == 0.0 or lt < c.best_lap:
				c.best_lap = lt
			quali_times.append(lt)
			events.append({"kind": "quali_lap", "time": lt, "best": c.best_lap, "n": quali_times.size()})
			if quali_times.size() >= quali_laps:
				c.finished = true
		return
	if done > c.laps and done >= 1:
		c.laps = done
		var lt := time - c.lap_start
		c.lap_start = time
		c.last_lap = lt
		var pb := c.best_lap == 0.0 or lt < c.best_lap
		if pb:
			c.best_lap = lt
		if mode == ATTRACT:
			return
		if c == player:
			events.append({"kind": "lap", "time": lt, "best": pb, "lap": c.laps})
		if not c.finished and (c.laps >= laps or leader_done >= 0.0):
			c.finished = true
			c.finish_time = time
			if leader_done < 0.0:
				leader_done = time
				events.append({"kind": "leader_finished", "car": c})
			if c == player:
				events.append({"kind": "finished"})


## Seconds `c` is behind `ahead` (by the last checkpoint `c` passed).
func gap(c: Car, ahead: Car) -> float:
	var k := c.cp_next - 1
	if k < 0 or k >= ahead.cp.size() or ahead.cp[k] < 0.0:
		return (ahead.dist - c.dist) / maxf(c.speed, 25.0)
	return maxf(c.cp[k] - ahead.cp[k], 0.0)


func _order() -> void:
	order.sort_custom(func(a: Car, b: Car) -> bool:
		if a.finished and b.finished:
			if a.laps != b.laps:
				return a.laps > b.laps
			return a.finish_time < b.finish_time
		if a.finished != b.finished:
			# a finished car is ahead of anyone who has not covered as many laps
			if a.finished:
				return a.dist >= b.dist - track.length * 0.5
			return a.dist > b.dist + track.length * 0.5
		return a.dist > b.dist)


func position_of(c: Car) -> int:
	return order.find(c) + 1


# --- pit stops ----------------------------------------------------------------

func _pit(c: Car, dt: float) -> void:
	if mode != RACE:
		return
	var ss := track.s_signed(c.s)
	var box := track.box_s(c.team)
	var ps := float(track.pit_side)
	match c.pit_state:
		0:
			# driving into the entry yourself also counts as calling in
			if stops and ss >= Track.PIT_IN0 and ss < Track.PIT_IN1 - 20.0 and c.d * ps > Track.HW + 0.6 and not c.finished:
				c.pit_request = true
				c.pit_state = 2
				events.append({"kind": "pit_in", "car": c})
			elif c.pit_request and ss > Track.PIT_IN0 - 150.0 and ss < Track.PIT_IN0 - 15.0 and not c.finished:
				c.pit_state = 1
		1:
			if ss >= Track.PIT_IN0 - 2.0 and ss < Track.PIT_IN1 and c.d * ps > Track.HW - 3.5:
				c.pit_state = 2
				events.append({"kind": "pit_in", "car": c})
			elif ss >= Track.PIT_IN1 or ss < Track.PIT_IN0 - 200.0:
				c.pit_state = 0
		2:
			if ss > box - 0.8 and (c.speed < 1.2 or ss > box + 0.6):
				c.pit_state = 3
				c.position = track.point_at(box, ps * Track.BOX_D)
				c.heading = track.dir_at(box).angle()
				c.rotation = c.heading
				c.vel = Vector2.ZERO
				var lvl: int = crew.get(c.team, 1)
				var base: float = Data.CREW.stop[clampi(lvl - 1, 0, 4)]
				c.set_meta("stop_base", base)
				c.set_meta("stop_t0", clock)
				if c == player and not bot:
					c.stop_left = 999.0
					pit_minigame = true
					events.append({"kind": "minigame", "base": base, "level": lvl})
				else:
					var t := base + rng.randf_range(0.0, 0.55)
					if rng.randf() < 0.05:
						t += rng.randf_range(0.8, 2.0)
					c.stop_left = t
					c.stop_time = t
		3:
			c.vel = Vector2.ZERO
			c.stop_left -= dt
			if c.stop_left <= 0.0:
				c.tyre = c.pit_next
				c.wear = 0.0
				c.used[c.tyre] = true
				c.stops += 1
				c.pit_state = 4
				c.pit_request = false
				c.ai.refresh()
				if c == player and guide:
					guide.rebuild()
				if c.stop_time < fastest_stop:
					fastest_stop = c.stop_time
					fastest_stop_car = c
				events.append({"kind": "pit_out", "car": c, "time": c.stop_time})
		4:
			if ss > Track.PIT_OUT1 - 6.0 or ss < Track.PIT_IN0 - 10.0:
				c.pit_state = 0


## The HUD's pit stop game is over: `extra` seconds lost to slow wheels.
func minigame_done(extra: float) -> void:
	pit_minigame = false
	if player == null or player.pit_state != 3:
		return
	var base: float = player.get_meta("stop_base", 3.0)
	var total := base + extra
	player.stop_time = total
	var spent := clock - float(player.get_meta("stop_t0", clock))
	player.stop_left = maxf(total - spent, 0.05)


# --- race end -----------------------------------------------------------------

func _check_end(dt: float) -> void:
	if ended_sent or mode == ATTRACT:
		return
	if mode == QUALI:
		if player and player.finished:
			if end_t < 0.0:
				end_t = clock
			if clock - end_t > 1.6:
				_send_end()
		return
	var all_done := true
	for c: Car in cars:
		if not c.finished:
			all_done = false
	var player_done := player != null and player.finished
	if player_done and end_t < 0.0:
		end_t = clock
	if all_done or (player_done and clock - end_t > 3.0) or (leader_done >= 0.0 and time - leader_done > 90.0) or (player == null and leader_done >= 0.0):
		_send_end()


func finish_now() -> void:
	_send_end()


func _send_end() -> void:
	if ended_sent:
		return
	ended_sent = true
	phase = DONE
	ended.emit(results())


func results() -> Dictionary:
	_order()
	var L := track.length
	var winner: Car = order[0] if order.size() > 0 else null
	var proj := {}
	for c: Car in cars:
		c.penalty = 0.0
		if mode == RACE and stops and c.used.size() < 2:
			c.penalty = 20.0
		if c.finished:
			proj[c] = [c.laps, c.finish_time]
		elif leader_done < 0.0:
			# race stopped early: order by distance
			proj[c] = [int(floor(c.dist / L)), time + (winner.dist - c.dist) / 60.0]
		else:
			# will finish when it next crosses the line
			var lf := mini(int(ceil(c.dist / L)), laps)
			var v := L / clampf(c.last_lap if c.last_lap > 0.0 else 70.0, 30.0, 200.0)
			proj[c] = [lf, time + (lf * L - c.dist) / v]
	var classified := cars.duplicate()
	classified.sort_custom(func(a: Car, b: Car) -> bool:
		var pa: Array = proj[a]
		var pb: Array = proj[b]
		if pa[0] != pb[0]:
			return pa[0] > pb[0]
		return pa[1] + a.penalty < pb[1] + b.penalty)
	var rows: Array = []
	var t0 := 0.0
	var top_laps := 0
	for k in classified.size():
		var c: Car = classified[k]
		var pc: Array = proj[c]
		var tt: float = pc[1] + c.penalty
		if k == 0:
			t0 = tt
			top_laps = pc[0]
		rows.append({
			"pos": k + 1, "id": c.driver_id, "name": c.driver, "code": c.code, "team": c.team,
			"team_name": c.team_name, "col": c.col, "is_player": c.is_player, "is_mate": c.is_mate,
			"grid": c.grid + 1, "time": tt, "gap": tt - t0, "lapped": maxi(top_laps - int(pc[0]), 0), "best": c.best_lap,
			"stops": c.stops, "stop_time": c.stop_time, "penalty": c.penalty, "tyre": c.tyre,
		})
	var best_lap := 0.0
	var best_by := ""
	for c: Car in cars:
		if c.best_lap > 0.0 and (best_lap == 0.0 or c.best_lap < best_lap):
			best_lap = c.best_lap
			best_by = c.driver
	return {"mode": mode, "rows": rows, "quali": quali_times.duplicate(), "best_lap": best_lap,
		"best_by": best_by, "fastest_stop": fastest_stop,
		"fastest_stop_by": fastest_stop_car.driver_id if fastest_stop_car else ""}


# --- camera and effects ---------------------------------------------------------

func _cam_target_dist(spd: float) -> float:
	var vp := get_viewport().get_visible_rect().size if is_inside_tree() else Vector2(1280, 800)
	# keep about the same amount of track in view on narrow screens
	var narrow := clampf(1.6 / maxf(vp.x / maxf(vp.y, 1.0), 0.5), 1.0, 1.6)
	var d := lerpf(92.0, 150.0, clampf(spd / 82.0, 0.0, 1.0)) * narrow
	if follow and follow.pit_state >= 2:
		d = 88.0
	if pit_minigame:
		d = 24.0
	return d / zoom_mul


func _camera(delta: float) -> void:
	if follow == null:
		return
	if mode == ATTRACT:
		_focus_t += delta
		if _focus_t > 9.0:
			_focus_t = 0.0
			follow = cars[rng.randi() % cars.size()]
	var v := follow.vel
	var ahead := v * 0.42
	if ahead.length() > 46.0:
		ahead = ahead.normalized() * 46.0
	# the camera looks down at an angle: there is less to see below the
	# car than above it, so look a little further ahead when driving down
	var down := Vector2(sin(yaw), cos(yaw))
	var dd := ahead.dot(down)
	if dd > 0.0:
		ahead += down * dd * 0.35
	var target := follow.position + ahead
	if pit_minigame:
		target = follow.position
	if cam_offset != Vector2.ZERO:
		var right := Vector2(cos(yaw), -sin(yaw))
		var upv := Vector2(-sin(yaw), -cos(yaw))
		target += right * cam_offset.x - upv * cam_offset.y
	cam_pos = cam_pos.lerp(target, 1.0 - exp(-delta * (6.0 if pit_minigame else 4.0)))
	cam_dist = lerpf(cam_dist, _cam_target_dist(follow.speed), 1.0 - exp(-delta * (3.0 if pit_minigame else 1.6)))
	cam_h = lerpf(cam_h, follow.height, 1.0 - exp(-delta * 3.0))
	shake = maxf(shake - delta * 2.5, 0.0)
	var sh := Vector3(rng.randf_range(-1, 1), 0.0, rng.randf_range(-1, 1)) * shake * 0.6
	var look := Vector3(cam_pos.x, cam_h, cam_pos.y)
	var pitch := PITCH
	if pit_minigame:
		pitch = deg_to_rad(62.0)
	cam.position = look + Basis(Vector3.UP, yaw) * Vector3(0.0, sin(pitch), cos(pitch)) * cam_dist + sh
	cam.rotation = Vector3(-pitch, yaw, 0.0)


## Ground point to minimap point: turned like the camera so up is up.
func map_point(p: Vector2) -> Vector2:
	return p.rotated(yaw)


## Where a car's wheel is on the screen (k: 0 front left .. 3 rear right).
func wheel_screen(c: Car, k: int) -> Vector2:
	var i := cars.find(c)
	if i < 0 or i >= models.size():
		return Vector2.ZERO
	return cam.unproject_position((models[i] as CarModel).wheel_point(k))


func car_point(c: Car, lift := 0.0) -> Vector3:
	return Vector3(c.position.x, c.height + lift, c.position.y)


func _skid(c: Car, dt: float) -> void:
	if not visual:
		return
	var near := c.position.distance_squared_to(cam_pos) < 190.0 * 190.0
	if not near:
		return
	var fwd := Vector2.from_angle(c.heading)
	var right := Vector2(-fwd.y, fwd.x)
	var t: float = c.get_meta("fx_t", 0.0) + dt
	# dust off the track
	if (c.surf == Track.GRASS or c.surf == Track.GRAVEL) and c.speed > 7.0:
		if t > 0.05:
			c.set_meta("fx_t", 0.0)
			var col := Color(view.t.theme.gravel) if c.surf == Track.GRAVEL else Color(view.t.theme.bg).darkened(0.25).lerp(Color("8a7356"), 0.5)
			for sy: float in [-0.8, 0.8]:
				var p2 := c.position - fwd * 1.8 + right * sy
				puffs.spawn(Vector3(p2.x, c.height + 0.3, p2.y), Vector3(-fwd.x * 2.0, 1.2, -fwd.y * 2.0) + Vector3(randf_range(-1, 1), 0, randf_range(-1, 1)),
					Color(col, 0.55), 0.9, 1.6, 4.2)
		else:
			c.set_meta("fx_t", t)
		return
	var strong := c.slip > 3.2 or c.lock > 0.0 or c.spin > 0.25
	if not strong or c.speed < 6.0:
		c.set_meta("fx_t", t)
		return
	if t < 0.045:
		c.set_meta("fx_t", t)
		return
	c.set_meta("fx_t", 0.0)
	var hill := track.slope_at(c.s)
	for sy: float in [-0.82, 0.82]:
		var p2 := c.position - fwd * 1.75 + right * sy
		skids.add(Vector3(p2.x, c.height + 0.025 + hill * fwd.dot(track.tng[c.ti]) * -1.75, p2.y), c.heading)
	if c.lock > 0.0 or c.spin > 0.25 or c.slip > 5.0:
		var p3 := c.position - fwd * 1.9
		puffs.spawn(Vector3(p3.x, c.height + 0.35, p3.y), Vector3(c.vel.x * 0.15, 1.0, c.vel.y * 0.15), Color(0.85, 0.86, 0.88, 0.5), 1.0, 1.4, 4.0)


## Pit crews around the cars stopped in their boxes.
func _crew() -> void:
	var mm := crew_mm.multimesh
	var n := 0
	var spots := [Vector2(1.55, -1.75), Vector2(1.55, 1.75), Vector2(-1.8, -1.8), Vector2(-1.8, 1.8), Vector2(3.4, 0.0), Vector2(-3.6, 0.0), Vector2(0.2, -2.3)]
	for c: Car in cars:
		if c.pit_state != 3 or n + spots.size() > mm.instance_count:
			continue
		var fwd := Vector2.from_angle(c.heading)
		var right := Vector2(-fwd.y, fwd.x)
		for q in spots.size():
			var sp: Vector2 = spots[q]
			var p2 := c.position + fwd * sp.x + right * sp.y
			var look := c.position + fwd * sp.x * 0.6 - p2
			var tr := Transform3D(Basis(Vector3.UP, atan2(-look.x, -look.y)).scaled(Vector3(1.0, 0.86 if q < 4 else 1.0, 1.0)), Vector3(p2.x, c.height, p2.y))
			mm.set_instance_transform(n, tr)
			mm.set_instance_color(n, c.col if q < 6 else Color("e8e8e8"))
			n += 1
	mm.visible_instance_count = n


## Wind lines round the followed car while it is in someone's tow.
func _tow_fx(delta: float) -> void:
	if follow == null or follow.draft < 0.25:
		return
	_fx_t += delta
	if _fx_t < 0.03:
		return
	_fx_t = 0.0
	var c := follow
	var fwd := Vector2.from_angle(c.heading)
	var right := Vector2(-fwd.y, fwd.x)
	var p2 := c.position + fwd * randf_range(-1.0, 6.0) + right * randf_range(-1.6, 1.6)
	streaks.spawn(Vector3(p2.x, c.height + randf_range(0.3, 1.2), p2.y), Vector3(c.vel.x * 0.8, 0.0, c.vel.y * 0.8),
		Color(1, 1, 1, 0.32 * c.draft), 0.45, 1.0, 1.0, c.heading)


class Skids extends MultiMeshInstance3D:
	const MAX := 1600
	var race: Race
	var next := 0
	var count := 0

	func _init() -> void:
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.use_colors = true
		var pm := PlaneMesh.new()
		pm.size = Vector2(1.1, 0.42)
		mm.mesh = pm
		mm.instance_count = MAX
		mm.visible_instance_count = 0
		multimesh = mm
		var m := StandardMaterial3D.new()
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		m.vertex_color_use_as_albedo = true
		m.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
		material_override = m
		cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF

	func add(pos: Vector3, ang: float) -> void:
		multimesh.set_instance_transform(next, Transform3D(Basis(Vector3.UP, -ang), pos))
		multimesh.set_instance_color(next, Color(0.05, 0.05, 0.06, 0.34))
		next = (next + 1) % MAX
		count = mini(count + 1, MAX)
		multimesh.visible_instance_count = count


class Puffs extends MultiMeshInstance3D:
	## Smoke, dust and wind lines: soft quads that grow and fade.
	var flat := false
	var pos := PackedVector3Array()
	var vel := PackedVector3Array()
	var age := PackedFloat32Array()
	var life := PackedFloat32Array()
	var s0 := PackedFloat32Array()
	var s1 := PackedFloat32Array()
	var ang := PackedFloat32Array()
	var col := PackedColorArray()
	var next := 0
	var size := 0

	static var _tex: ImageTexture

	func setup(is_flat: bool, n: int) -> void:
		flat = is_flat
		size = n
		pos.resize(n)
		vel.resize(n)
		age.resize(n)
		life.resize(n)
		s0.resize(n)
		s1.resize(n)
		ang.resize(n)
		col.resize(n)
		life.fill(0.0)
		age.fill(1.0)
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.use_colors = true
		var qm := QuadMesh.new()
		qm.size = Vector2(1, 1)
		mm.mesh = qm
		mm.instance_count = n
		mm.visible_instance_count = n
		for k in n:
			mm.set_instance_transform(k, Transform3D(Basis().scaled(Vector3.ZERO), Vector3.ZERO))
		multimesh = mm
		var m := StandardMaterial3D.new()
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		m.vertex_color_use_as_albedo = true
		m.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
		m.cull_mode = BaseMaterial3D.CULL_DISABLED
		m.albedo_texture = Puffs.soft_tex(flat)
		material_override = m
		cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF

	static func soft_tex(streak: bool) -> ImageTexture:
		var img := Image.create(64, 64, false, Image.FORMAT_RGBA8)
		for y in 64:
			for x in 64:
				var dx := (x - 31.5) / 31.5
				var dy := (y - 31.5) / 31.5
				var a := 0.0
				if streak:
					a = clampf(1.0 - absf(dy) * 1.0, 0.0, 1.0) * clampf(1.0 - absf(dx), 0.0, 1.0)
					a = a * a
				else:
					a = clampf(1.0 - sqrt(dx * dx + dy * dy), 0.0, 1.0)
					a = a * a * (3.0 - 2.0 * a)
				img.set_pixel(x, y, Color(1, 1, 1, a))
		return ImageTexture.create_from_image(img)

	func spawn(p: Vector3, v: Vector3, c: Color, lf: float, a: float, b: float, heading := 0.0) -> void:
		pos[next] = p
		vel[next] = v
		col[next] = c
		life[next] = lf
		age[next] = 0.0
		s0[next] = a
		s1[next] = b
		ang[next] = heading
		next = (next + 1) % size

	func tick(dt: float, cam: Camera3D) -> void:
		var mm := multimesh
		var cb := cam.global_transform.basis
		for k in size:
			if age[k] >= life[k]:
				continue
			age[k] += dt
			if age[k] >= life[k]:
				mm.set_instance_transform(k, Transform3D(Basis().scaled(Vector3.ZERO), Vector3.ZERO))
				continue
			var f := age[k] / life[k]
			pos[k] += vel[k] * dt
			vel[k] *= 1.0 - minf(dt * 2.5, 0.5)
			var sz := lerpf(s0[k], s1[k], sqrt(f))
			var c := col[k]
			c.a *= (1.0 - f) * minf(f * 8.0, 1.0)
			mm.set_instance_color(k, c)
			if flat:
				# a line lying along the heading, seen from above
				var b := Basis(Vector3.UP, -ang[k]) * Basis(Vector3(1, 0, 0), -PI * 0.5)
				mm.set_instance_transform(k, Transform3D(b.scaled(Vector3(sz * 4.5, 0.12 * sz, 1.0)), pos[k]))
			else:
				mm.set_instance_transform(k, Transform3D(cb.scaled(Vector3(sz, sz, sz)), pos[k]))


class Tags extends Node2D:
	## Little markers over your car and your teammate's (screen space).
	var race: Race

	func _draw() -> void:
		if race == null or race.mode == Race.ATTRACT or race.cam == null or race.pit_minigame:
			return
		for c: Car in race.cars:
			if not (c.is_player or c.is_mate):
				continue
			var w := race.car_point(c, 2.4)
			if race.cam.is_position_behind(w):
				continue
			var p := race.cam.unproject_position(w)
			var col := Color("ffffff") if c.is_player else c.col.lightened(0.25)
			var tri := PackedVector2Array([p + Vector2(-9, -16), p + Vector2(9, -16), p + Vector2(0, -2)])
			var sh := PackedVector2Array([tri[0] + Vector2(1.5, 2.5), tri[1] + Vector2(1.5, 2.5), tri[2] + Vector2(1.5, 2.5)])
			draw_colored_polygon(sh, Color(0, 0, 0, 0.35))
			draw_colored_polygon(tri, col)


class LineGuide extends MeshInstance3D:
	## The racing line painted on the track, faint: red where you brake,
	## green where you can accelerate. Worked out for your own car.
	var race: Race
	var only_brake := false

	func rebuild() -> void:
		var c := race.player
		if c == null:
			return
		var t := race.track
		var v := c.ai.profile
		var n := t.n
		var mb := MB.new()
		var hw := 0.38
		for i in n:
			var j := (i + 1) % n
			var dv := v[(i + 2) % n] - v[i]
			var col := Color(1, 1, 1, 0.13)
			if dv < -0.25:
				col = Color(1.0, 0.25, 0.2, 0.36)
			elif dv > 0.25:
				col = Color(0.35, 1.0, 0.5, 0.2)
			elif only_brake:
				continue
			if only_brake and dv >= -0.25:
				continue
			var a := t.line_pts[i]
			var b := t.line_pts[j]
			var na := t.nrm[i]
			var nb := t.nrm[j]
			var ha := t.h[i] + 0.03
			var hb := t.h[j] + 0.03
			mb.quad(Vector3(a.x - na.x * hw, ha, a.y - na.y * hw), Vector3(b.x - nb.x * hw, hb, b.y - nb.y * hw),
				Vector3(b.x + nb.x * hw, hb, b.y + nb.y * hw), Vector3(a.x + na.x * hw, ha, a.y + na.y * hw), Vector3.UP, col)
		mesh = mb.mesh()
		var m := StandardMaterial3D.new()
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		m.vertex_color_use_as_albedo = true
		m.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
		m.cull_mode = BaseMaterial3D.CULL_DISABLED
		material_override = m
		cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
