extends SceneTree
## Can the car be driven with keys? The AI decides, but its inputs are cut
## down to on/off keys (gas, brake, left, right) and go through the same
## input path as a player on a keyboard, assists on.
##   godot --headless --path . --script res://tests/keyboard_test.gd -- --track=3

func _init() -> void:
	var track_i := 0
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--track="):
			track_i = int(a.substr(8))
	var race := Race.new()
	var parts := {"engine": 5, "aero": 5, "brakes": 5, "chassis": 5}
	var e := {"team": 0, "name": "YOU", "code": "YOU", "col": Color.ORANGE, "col2": Color.WHITE, "team_name": "T",
		"params": Data.car_params(parts), "pace": 0.95, "cons": 1.0, "is_player": true, "tyre": "M", "grid": 0}
	race.setup(TrackData.TRACKS[track_i], [e], {"mode": Race.QUALI, "laps": 5, "bot": false, "seed": 1,
		"settings": {"abs": true, "tc": true, "steer": true}})
	root.add_child(race)
	var c: Car = race.player
	var offs := 0
	var walls := 0
	var steps := 0
	var last_surf := 0
	var acc_s := 0.0
	var acc_g := 0.0
	while not race.ended_sent and steps < 60 * 400:
		# what would the AI do?
		var keep := [c.throttle, c.brake, c.steer]
		c.ai.drive(Race.DT, race.cars)
		# tap the keys like a person would (sigma-delta: hold for longer the more you need)
		acc_g += c.throttle
		var g := 1.0 if acc_g >= 0.5 else 0.0
		acc_g -= g
		var b := 1.0 if c.brake > 0.3 else 0.0
		acc_s += c.steer
		var s := 0.0
		if acc_s >= 0.5:
			s = 1.0
		elif acc_s <= -0.5:
			s = -1.0
		acc_s -= s
		c.throttle = keep[0]
		c.brake = keep[1]
		c.steer = keep[2]
		race.ext = {"steer": s, "gas": g, "brake": b}
		race.step(Race.DT)
		steps += 1
		if c.surf != Track.ASPHALT and c.surf != Track.KERB and c.surf != Track.PIT and last_surf != c.surf:
			offs += 1
		last_surf = c.surf
		if c.bump > 3.0:
			walls += 1
		c.bump = 0.0
	var prof := race.track.profile_lap_time(c.ai.profile)
	print("%s: key laps %s  (AI profile %.2f)  off-track %d, wall hits %d" % [race.track.info.name, str(race.quali_times), prof, offs, walls])
	quit()
