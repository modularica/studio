class_name Car
extends Node
## A formula car's physics on the ground plane, nose along +x. Tyre grip
## is a friction ellipse (brake / drive / corner share it), downforce grows
## with speed, the front washes out when it runs out of grip, wheels lock
## or spin when the assists are off. Hills pull the car back or push it on,
## a crest makes it light, a car in front cuts the drag (slipstream).
## Units are metres and seconds. CarModel draws it in 3D.

const WHEELBASE := 3.6
const R := 1.0          # collision circle radius
const CIRCLE := 1.55    # circles at ±CIRCLE along the car
const G := 9.81

var position := Vector2.ZERO
var rotation := 0.0

# identity
var team := 0           # team slot (pit box)
var col := Color.WHITE
var col2 := Color.BLACK
var helmet := Color.WHITE
var driver := ""
var code := ""
var is_player := false
var is_mate := false
var team_name := ""
var driver_id := ""

# setup
var p: Dictionary = {}
var tyre := "M"
var wear := 0.0
var wear_k := 0.0       # wear per metre at normal use
var used := {}
var abs_on := true
var tc_on := true
var steer_help := true

# input
var throttle := 0.0
var brake := 0.0
var steer := 0.0

# physics state
var vel := Vector2.ZERO
var heading := 0.0
var omega := 0.0
var steer_angle := 0.0
var slip := 0.0
var lock := 0.0
var spin := 0.0
var surf := 0
var speed := 0.0
var vf := 0.0
var bump := 0.0         # strength of the last hit, for sound/shake
var grade := 0.0        # slope along the car's nose (+ uphill)
var crest := 0.0        # vertical curvature under the car (- over a crest)
var draft := 0.0        # 0..1 slipstream from the car in front
var dirty := 0.0        # 0..1 turbulent air close behind someone
var height := 0.0
var wheel_spin := 0.0   # wheel rotation angle for the model
var gear := 1
var rpm := 0.3
var ghost := 0.0        # seconds left passing through other cars (unsticking)
var stuck_t := 0.0

# track position
var ti := 0
var s := 0.0
var d := 0.0

# race bookkeeping
var dist := 0.0
var laps := 0
var finished := false
var finish_time := 0.0
var lap_start := 0.0
var last_lap := 0.0
var best_lap := 0.0
var cp := PackedFloat32Array()
var cp_next := 0
var pit_state := 0      # 0 racing, 1 heading for the pit entry, 2 in the lane, 3 stopped, 4 leaving
var pit_request := false
var pit_next := "H"
var stop_left := 0.0
var stop_time := 0.0
var stops := 0
var penalty := 0.0
var grid := 0
var frozen := true
var launch := 0.0
var ai: DriverAI


func setup(params: Dictionary) -> void:
	p = params


func tyre_grip() -> float:
	var base: float = Data.TYRES[tyre].grip
	var f := 1.0 - 0.085 * wear if wear < 0.72 else 1.0 - 0.0612 - 0.62 * (wear - 0.72)
	return base * maxf(f, 0.6)


func steer_max() -> float:
	return lerpf(0.42, 0.085, clampf(absf(vf) / 75.0, 0.0, 1.0))


func place(pos: Vector2, ang: float) -> void:
	position = pos
	heading = ang
	rotation = ang
	vel = Vector2.ZERO
	omega = 0.0


func step(dt: float) -> void:
	if frozen:
		vel = Vector2.ZERO
		omega = 0.0
		speed = 0.0
		vf = 0.0
		slip = 0.0
		_gearbox(dt)
		return
	var fwd := Vector2.from_angle(heading)
	var right := Vector2(-fwd.y, fwd.x)
	vf = vel.dot(fwd)
	speed = vel.length()
	var sd: Dictionary = Track.SURF[surf]
	var tg := tyre_grip() * (1.0 - 0.05 * dirty)
	var light := clampf(1.0 + crest * vf * vf / G, 0.72, 1.3)
	var load: float = G * light + p.df * vf * vf
	var grip: float = p.mu * load * sd.grip * tg
	var bgrip: float = p.brake * load * sd.grip * tg
	var dgrip := grip * 0.72

	# steering decides how much grip the corner needs; what is left can
	# brake or drive (with ABS/TC the car keeps steering, without them the
	# wheels lock or spin when you ask for too much)
	var delta0 := steer * steer_max()
	var a_lat_req := minf(absf(vf * vf * tan(delta0) / WHEELBASE), grip)
	var lat_use := clampf(a_lat_req / maxf(grip, 0.01), 0.0, 1.0)
	var long_room := sqrt(maxf(1.0 - lat_use * lat_use, 0.0))
	var acc := 0.0
	var lat_frac := 1.0
	lock = 0.0
	spin = 0.0
	if brake > 0.01 and vf > 0.5:
		var cap := bgrip * maxf(long_room, 0.3)
		var want := brake * bgrip
		if want > cap:
			if abs_on or vf < 8.0:
				want = cap
			else:
				lock = clampf((want - cap) / maxf(cap, 0.1) * 2.0, 0.0, 1.0)
		if lock > 0.35:
			acc = -bgrip * 0.8
			lat_frac = 0.25
		else:
			acc = -want
			lat_frac = sqrt(maxf(1.0 - pow(want / bgrip, 2.0), 0.0))
	elif brake > 0.01 and vf <= 0.5 and throttle < 0.05:
		acc = -brake * 4.0 if vf > -7.0 else 0.0
	elif throttle > 0.01:
		var want := throttle * minf(p.power / maxf(absf(vf), 4.0), 15.0)
		var cap := dgrip * maxf(long_room, 0.2)
		if want > cap:
			if tc_on:
				want = cap
			else:
				spin = clampf((want - cap) / maxf(cap, 0.1), 0.0, 1.0)
				want = cap * (1.0 - 0.2 * spin)
		acc = want
		lat_frac = sqrt(maxf(1.0 - pow(want / dgrip, 2.0) * 0.6, 0.0))

	# steering and yaw
	var avf := maxf(absf(vf), 2.0)
	var a_front := grip * lat_frac
	var a_rear := grip * lat_frac * (1.0 - 0.6 * spin)
	var delta := delta0
	if steer_help and absf(vf) > 8.0:
		var lim := atan(a_front / (avf * avf) * WHEELBASE) * 1.08
		delta = clampf(delta, -lim, lim)
	steer_angle = delta
	var w_geo := vf * tan(delta) / WHEELBASE
	var w_max := a_front / avf
	var w_target := clampf(w_geo, -w_max, w_max)
	if spin > 0.0:
		w_target += signf(w_geo if absf(w_geo) > 0.01 else omega) * spin * 0.8
	if lock > 0.0:
		w_target *= 0.25
	if absf(vf) < 4.0:
		w_target = w_geo
	omega = lerpf(omega, w_target, 1.0 - exp(-dt * 12.0))
	heading += omega * dt

	# velocity (hills pull along the slope)
	fwd = Vector2.from_angle(heading)
	right = Vector2(-fwd.y, fwd.x)
	vel += fwd * (acc - G * grade) * dt
	speed = vel.length()
	if speed > 0.01:
		var drag: float = (p.drag * (1.0 - 0.32 * draft) * speed * speed + 0.12 + sd.drag * speed) * dt
		vel -= vel / speed * minf(drag, speed)
	# tyres pull the velocity back in line with the car
	var vl := vel.dot(right)
	var cap := a_rear * dt
	if lock > 0.0:
		cap = grip * 0.3 * dt
	vel -= right * clampf(vl, -cap, cap)
	slip = absf(vel.dot(right))
	speed = vel.length()
	vf = vel.dot(fwd)
	position += vel * dt
	rotation = heading
	# tyre wear: distance, harder when sliding or cornering hard
	var used_lat := absf(vf * omega) / maxf(grip, 1.0)
	wear += speed * dt * wear_k * float(Data.TYRES[tyre].wear) * float(p.wear) * (0.65 + 0.55 * used_lat + 0.08 * slip + 1.6 * lock + 0.5 * spin)
	wear = minf(wear, 1.0)
	wheel_spin = fmod(wheel_spin + vf * dt / 0.36, TAU)
	_gearbox(dt)


## A pretend 8-speed gearbox, only for the engine sound and the HUD.
func _gearbox(dt: float) -> void:
	var tops := [0.0, 21.0, 31.0, 41.0, 51.0, 61.0, 71.0, 81.0, 200.0]
	var v := maxf(vf, 0.0)
	if v > float(tops[gear]) * 0.985 and gear < 8:
		gear += 1
	elif gear > 1 and v < float(tops[gear - 1]) * 0.8:
		gear -= 1
	var lo: float = float(tops[gear - 1]) * 0.62
	var hi: float = float(tops[gear])
	var target := clampf((v - lo) / maxf(hi - lo, 1.0), 0.0, 1.0)
	if gear == 1:
		target = clampf(v / hi, 0.0, 1.0) * 0.8 + throttle * 0.15
	if frozen:
		target = 0.08 + throttle * 0.5
	rpm = lerpf(rpm, target, 1.0 - exp(-dt * 18.0))


## Draws a car (nose along +x, metres) on any canvas item.
static func paint(ci: CanvasItem, c1: Color, c2: Color, hc: Color, steer_a := 0.0, shadow := true) -> void:
	var dark := Color("17181b")
	if shadow:
		ci.draw_colored_polygon(_rect(Vector2(-2.85, -1.2), Vector2(5.9, 2.4)), Color(0, 0, 0, 0.2))
	for sy: float in [-1.0, 1.0]:
		ci.draw_colored_polygon(_rect(Vector2(-2.25, sy * 0.82 - 0.29), Vector2(0.95, 0.58)), dark)
	for sy: float in [-1.0, 1.0]:
		var c := Vector2(1.55, sy * 0.8)
		var pts := PackedVector2Array()
		for q: Vector2 in [Vector2(-0.42, -0.24), Vector2(0.42, -0.24), Vector2(0.42, 0.24), Vector2(-0.42, 0.24)]:
			pts.append(c + q.rotated(steer_a))
		ci.draw_colored_polygon(pts, dark)
	ci.draw_line(Vector2(1.55, -0.8), Vector2(1.2, 0.0), Color("2a2c31"), 0.12)
	ci.draw_line(Vector2(1.55, 0.8), Vector2(1.2, 0.0), Color("2a2c31"), 0.12)
	var body := PackedVector2Array([
		Vector2(2.72, 0.0), Vector2(2.1, 0.17), Vector2(1.0, 0.27), Vector2(0.45, 0.42),
		Vector2(-0.1, 0.72), Vector2(-1.35, 0.68), Vector2(-1.95, 0.38), Vector2(-2.5, 0.3),
		Vector2(-2.5, -0.3), Vector2(-1.95, -0.38), Vector2(-1.35, -0.68), Vector2(-0.1, -0.72),
		Vector2(0.45, -0.42), Vector2(1.0, -0.27), Vector2(2.1, -0.17)])
	ci.draw_colored_polygon(body, c1)
	ci.draw_colored_polygon(PackedVector2Array([Vector2(2.7, 0.0), Vector2(1.0, 0.11), Vector2(-2.4, 0.11), Vector2(-2.4, -0.11), Vector2(1.0, -0.11)]), c2)
	ci.draw_colored_polygon(PackedVector2Array([Vector2(-0.1, 0.72), Vector2(-1.35, 0.68), Vector2(-1.2, 0.48), Vector2(0.0, 0.5)]), c1.darkened(0.2))
	ci.draw_colored_polygon(PackedVector2Array([Vector2(-0.1, -0.72), Vector2(-1.35, -0.68), Vector2(-1.2, -0.48), Vector2(0.0, -0.5)]), c1.darkened(0.2))
	ci.draw_colored_polygon(_rect(Vector2(2.22, -0.98), Vector2(0.36, 1.96)), c2)
	ci.draw_colored_polygon(_rect(Vector2(-2.82, -0.62), Vector2(0.4, 1.24)), c2)
	ci.draw_colored_polygon(_rect(Vector2(-2.82, -0.62), Vector2(0.4, 0.14)), c1)
	ci.draw_colored_polygon(_rect(Vector2(-2.82, 0.48), Vector2(0.4, 0.14)), c1)
	ci.draw_circle(Vector2(0.15, 0.0), 0.34, Color("121316"))
	ci.draw_circle(Vector2(0.05, 0.0), 0.24, hc)
	ci.draw_line(Vector2(0.62, 0.0), Vector2(0.32, 0.0), Color("26282c"), 0.09)
	ci.draw_arc(Vector2(0.1, 0.0), 0.36, -1.2, 1.2, 10, Color("26282c"), 0.08)


static func _rect(pos: Vector2, size: Vector2) -> PackedVector2Array:
	return PackedVector2Array([pos, pos + Vector2(size.x, 0), pos + size, pos + Vector2(0, size.y)])
