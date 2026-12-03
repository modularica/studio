class_name Race
extends Node2D
## One session on a circuit: qualifying (just you, flying laps) or a race
## (start lights, laps, pit stops, timing, classification). Steps at a fixed
## 60 Hz. The HUD reads this node; events go out through `events`.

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
var cam: Camera2D
var cam_zoom := 7.0
var cam_pos := Vector2.ZERO
var shake := 0.0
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


func setup(track_data: Dictionary, entries: Array, opts: Dictionary) -> void:
	mode = opts.get("mode", RACE)
	laps = int(opts.get("laps", 5))
	settings = opts.get("settings", {})
	bot = bool(opts.get("bot", false))
	rng.seed = int(opts.get("seed", 1))
	zoom_mul = {"near": 1.2, "normal": 1.0, "far": 0.8}.get(str(settings.get("zoom", "normal")), 1.0)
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
	skids = Skids.new()
	skids.z_index = -7
	add_child(skids)
	ncp = int(track.length / CP)
	for e in entries:
		_add_car(e)
	if player != null and not bot and mode != ATTRACT and str(settings.get("line", "full")) != "off":
		guide = LineGuide.new()
		guide.race = self
		guide.only_brake = str(settings.get("line", "full")) == "brake"
		guide.z_index = -8
		add_child(guide)
	tags = Tags.new()
	tags.race = self
	tags.z_index = 8
	add_child(tags)
	cam = Camera2D.new()
	add_child(cam)
	cam.make_current()
	follow = player if player != null else (cars[0] if cars.size() > 0 else null)
	if follow:
		cam_pos = follow.position
		cam.position = cam_pos
	cam.zoom = Vector2(cam_zoom, cam_zoom)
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
	c.wear_k = 1.0 / (track.length * maxf(float(laps), 3.0) * 0.6)
	if c.is_player and not bot:
		c.abs_on = bool(settings.get("abs", true))
		c.tc_on = bool(settings.get("tc", true))
		c.steer_help = bool(settings.get("steer", true))
	crew[c.team] = int(e.get("crew", 1))
	add_child(c)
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
	_camera(delta)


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
	_order()
	_check_end(dt)


func _controls(c: Car, dt: float) -> void:
	if c.frozen:
		c.throttle = 0.0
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
	if c.pit_state != 0 or c.pit_request:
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
			if ss >= Track.PIT_IN0 and ss < Track.PIT_IN1 - 20.0 and c.d * ps > Track.HW + 0.6 and not c.finished:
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
					guide.queue_redraw()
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
		if mode == RACE and c.used.size() < 2:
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
	var target := follow.position + ahead
	cam_pos = cam_pos.lerp(target, 1.0 - exp(-delta * 4.0))
	var spd := follow.speed
	var vp := get_viewport_rect().size
	var base := clampf(minf(vp.x / 1280.0, vp.y / 800.0), 0.5, 3.0)
	var z := lerpf(10.0, 6.0, clampf(spd / 82.0, 0.0, 1.0)) * base * zoom_mul
	if follow.pit_state >= 2:
		z = 9.0 * base * zoom_mul
	cam_zoom = lerpf(cam_zoom, z, 1.0 - exp(-delta * 1.6))
	cam.zoom = Vector2(cam_zoom, cam_zoom)
	shake = maxf(shake - delta * 2.5, 0.0)
	var sh := Vector2(rng.randf_range(-1, 1), rng.randf_range(-1, 1)) * shake * 1.2
	cam.position = cam_pos + sh
	tags.queue_redraw()


func _skid(c: Car, dt: float) -> void:
	var strong := c.slip > 3.2 or c.lock > 0.0 or c.spin > 0.25
	if not strong or c.speed < 6.0 or c.surf == Track.GRASS or c.surf == Track.GRAVEL:
		return
	var t: float = c.get_meta("skid_t", 0.0) + dt
	if t < 0.045:
		c.set_meta("skid_t", t)
		return
	c.set_meta("skid_t", 0.0)
	var fwd := Vector2.from_angle(c.heading)
	var right := Vector2(-fwd.y, fwd.x)
	for sy: float in [-0.82, 0.82]:
		skids.add(c.position - fwd * 1.75 + right * sy, c.heading)


class Skids extends MultiMeshInstance2D:
	const MAX := 1800
	var next := 0
	var count := 0

	func _init() -> void:
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_2D
		mm.use_colors = true
		var qm := QuadMesh.new()
		qm.size = Vector2(1.1, 0.5)
		mm.mesh = qm
		mm.instance_count = MAX
		mm.visible_instance_count = 0
		multimesh = mm

	func add(pos: Vector2, ang: float) -> void:
		var t := Transform2D(ang, pos)
		multimesh.set_instance_transform_2d(next, t)
		multimesh.set_instance_color(next, Color(0.08, 0.08, 0.09, 0.42))
		next = (next + 1) % MAX
		count = mini(count + 1, MAX)
		multimesh.visible_instance_count = count


class Tags extends Node2D:
	## Little markers over your car and your teammate's.
	var race: Race

	func _draw() -> void:
		if race == null or race.mode == Race.ATTRACT:
			return
		var z := maxf(race.cam_zoom, 0.1)
		var k := 7.0 / z
		for c: Car in race.cars:
			if not (c.is_player or c.is_mate):
				continue
			var p := c.position + Vector2(0, -4.2 * k)
			var col := Color("ffffff") if c.is_player else c.col.lightened(0.2)
			var tri := PackedVector2Array([p + Vector2(-1.2, -1.5) * k, p + Vector2(1.2, -1.5) * k, p + Vector2(0, 0.4) * k])
			draw_colored_polygon(tri, Color(0, 0, 0, 0.35))
			draw_colored_polygon(PackedVector2Array([tri[0] + Vector2(0, -0.25) * k, tri[1] + Vector2(0, -0.25) * k, tri[2] + Vector2(0, -0.25) * k]), col)


class LineGuide extends Node2D:
	## The racing line painted on the track: red where you brake, green
	## where you can accelerate. Worked out for your own car.
	var race: Race
	var only_brake := false

	func _draw() -> void:
		var c := race.player
		if c == null:
			return
		var t := race.track
		var v := c.ai.profile
		var n := t.n
		for i in n:
			var j := (i + 1) % n
			var dv := v[(i + 2) % n] - v[i]
			var col := Color(1, 1, 1, 0.32)
			if dv < -0.25:
				col = Color(1.0, 0.22, 0.18, 0.62)
			elif dv > 0.25:
				col = Color(0.3, 0.95, 0.45, 0.42)
			elif only_brake:
				continue
			if only_brake and dv >= -0.25:
				continue
			draw_line(t.line_pts[i], t.line_pts[j], col, 0.7)
