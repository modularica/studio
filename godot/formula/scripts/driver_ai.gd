class_name DriverAI
extends RefCounted
## Drives a car round the racing line: pure-pursuit steering to a point
## ahead, throttle/brake to a speed profile worked out from the car's
## numbers, a little traffic sense (follow, pass on the side with room,
## keep off cars alongside) and the odd mistake. Also drives every car,
## the player's too, through the pit lane.

var car: Car
var track: Track
var pace := 0.95
var consistency := 0.8
var profile := PackedFloat32Array()
var brake_cap := PackedFloat32Array()   # fastest you can be and still make the corners ahead
var lat := 0.0
var lat_target := 0.0
var follow := INF
var mistake := 0.0
var rng := RandomNumberGenerator.new()
var plan_lap := 2
var plan_tyre := "H"
var _last_slow := -1


func setup(c: Car, t: Track, pace_: float, cons: float, seed: int) -> void:
	car = c
	track = t
	pace = pace_
	consistency = cons
	rng.seed = seed
	refresh()


func refresh() -> void:
	var pr := track.speed_profiles(car.p, pace * float(Data.TYRES[car.tyre].grip))
	profile = pr[0]
	brake_cap = pr[1]


func target_speed(s: float, ahead: float) -> float:
	var i := track.idx_at(s + ahead)
	var v := profile[i]
	for k in range(1, 4):
		v = minf(v, profile[(i + k) % track.n])
	return v


## Racing (pit_state 0 or 1).
func drive(dt: float, cars: Array) -> void:
	var c := car
	_traffic(cars)
	lat = move_toward(lat, lat_target, dt * 2.2)
	mistake = maxf(mistake - dt, 0.0)
	var v := maxf(c.vf, 0.0)
	var look := clampf(8.0 + v * 0.42, 8.0, 38.0)
	var ts := c.s + look
	var bound := Track.HW - 1.3
	var want_d := clampf(track.line_at(ts) + lat, -bound, bound)
	if c.pit_state == 1:
		# move over to the pit side of the track before the entry
		var ss := track.s_signed(c.s)
		var k_side := smoothstep(Track.PIT_IN0 - 150.0, Track.PIT_IN0 - 50.0, ss)
		want_d = lerpf(want_d, float(track.pit_side) * (Track.HW - 1.4), k_side)
		if ss > Track.PIT_IN0 - 30.0:
			var pl := track.pit_lane_d(ts)
			if not is_nan(pl):
				want_d = pl
	_steer_to(track.point_at(ts, want_d))
	# speed
	var vt := target_speed(c.s, v * 0.14 + 3.0)
	var tyre_f := sqrt(c.tyre_grip() / float(Data.TYRES[c.tyre].grip))
	vt *= tyre_f
	var off_line := absf(want_d - track.line_at(ts))
	if off_line > 1.2 and absf(track.line_k[c.ti]) > 1.0 / 150.0:
		vt *= 1.0 - 0.012 * off_line
	# a mistake: brakes a little late for one corner
	var slow_here := vt < v - 6.0
	if slow_here and _last_slow != c.ti / 20:
		_last_slow = c.ti / 20
		if rng.randf() < (1.0 - consistency) * 0.07:
			mistake = 1.3
	if mistake > 0.0:
		vt *= 1.07
	if c.pit_state == 1:
		var to_limit := Track.LIMIT0 - track.s_signed(c.s)
		if to_limit < 250.0:
			vt = minf(vt, sqrt(Track.PIT_SPEED * Track.PIT_SPEED + 2.0 * 9.0 * maxf(to_limit, 0.0)))
	vt = minf(vt, follow)
	# faster than planned on a straight (a tow, a downhill run): stay flat
	# out as long as the corners ahead can still be made
	if c.vf > vt + 0.3 and follow == INF and mistake <= 0.0 and c.pit_state == 0 \
			and absf(track.line_k[c.ti]) < 1.0 / 400.0:
		var i := track.idx_at(c.s + v * 0.14 + 3.0)
		var vb := brake_cap[i]
		for k in range(1, 4):
			vb = minf(vb, brake_cap[(i + k) % track.n])
		if c.vf < vb * tyre_f - 0.8:
			c.throttle = 1.0
			c.brake = 0.0
			return
	_speed_to(vt)


func _steer_to(target: Vector2) -> void:
	var c := car
	var local := (target - c.position).rotated(-c.heading)
	var alpha := atan2(local.y, local.x)
	var ld := maxf(local.length(), 1.0)
	var kappa := 2.0 * sin(alpha) / ld
	var delta := atan(kappa * Car.WHEELBASE)
	c.steer = clampf(delta / c.steer_max(), -1.0, 1.0)


func _speed_to(vt: float) -> void:
	var c := car
	if c.vf > vt + 0.3:
		c.throttle = 0.0
		c.brake = clampf(0.45 + (c.vf - vt) * 0.25, 0.0, 1.0)
	elif c.vf < vt - 0.4:
		c.throttle = 1.0
		c.brake = 0.0
	else:
		c.throttle = 0.5
		c.brake = 0.0


func _traffic(cars: Array) -> void:
	var c := car
	lat_target = 0.0
	follow = INF
	var L := track.length
	for o: Car in cars:
		if o == c or o.pit_state >= 2:
			continue
		var ds := fposmod(o.s - c.s + L * 0.5, L) - L * 0.5
		if ds < -8.0 or ds > 45.0:
			continue
		var dl := o.d - c.d
		if ds > 0.0 and absf(dl) < 2.4:
			# someone in front of us
			if ds < 26.0 and c.vf > o.vf - 2.0:
				var room_left := o.d + Track.HW
				var room_right := Track.HW - o.d
				var side := -1.0 if room_left > room_right else 1.0
				var want := o.d + side * 3.1
				want = clampf(want, -Track.HW + 1.3, Track.HW - 1.3)
				lat_target = want - track.line_at(c.s + 10.0)
				follow = minf(follow, o.vf + maxf(ds - 8.0, 0.0) * 0.7)
		elif absf(ds) < 6.5 and absf(dl) < 2.9:
			# alongside: keep a car's width away
			lat_target += -signf(dl) * 1.6


## Pit lane (pit_state 2..4): follow the lane, keep the limiter, stop in the box.
func drive_pit(dt: float, cars: Array) -> void:
	var c := car
	var ss := track.s_signed(c.s)
	var v := maxf(c.vf, 0.0)
	var look := clampf(6.0 + v * 0.4, 6.0, 24.0)
	var box := track.box_s(c.team)
	var want_d := track.pit_lane_d(c.s + look)
	if is_nan(want_d):
		want_d = track.line_at(c.s + look)
	var ps := float(track.pit_side)
	var sl := ss + look
	if sl > Track.PIT_IN1 and sl < Track.PIT_OUT0:
		want_d = ps * Track.FAST_D
	if c.pit_state == 2 and box - ss < 26.0:
		want_d = ps * Track.BOX_D
	if c.pit_state == 4 and ss - box < 2.0:
		want_d = ps * Track.BOX_D
	_steer_to(track.point_at(c.s + look, want_d))
	var vt := 80.0
	if ss >= Track.LIMIT0 - 2.0 and ss <= Track.LIMIT1:
		vt = Track.PIT_SPEED
	elif ss < Track.LIMIT0:
		vt = sqrt(Track.PIT_SPEED * Track.PIT_SPEED + 2.0 * 9.0 * maxf(Track.LIMIT0 - ss, 0.0))
	if c.pit_state == 2:
		var to_box := box - ss
		vt = minf(vt, sqrt(2.0 * 5.0 * maxf(to_box, 0.0)))
	# do not drive into the car in front in the lane
	var L := track.length
	for o: Car in cars:
		if o == c or o.pit_state < 2:
			continue
		var ds := fposmod(o.s - c.s + L * 0.5, L) - L * 0.5
		if ds > 0.0 and ds < 14.0 and absf(o.d - c.d) < 2.2:
			vt = minf(vt, maxf(ds - 8.0, 0.0) * 1.2)
	_speed_to(vt)
