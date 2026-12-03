extends SceneTree
## One AI car alone: compare its real lap with the speed profile it follows.
##   godot --headless --path . --script res://tests/lap_probe.gd -- --track=0 --lvl=5 --pace=0.95

func _init() -> void:
	var track_i := 0
	var lvl := 5.0
	var pace := 0.95
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--track="):
			track_i = int(a.substr(8))
		elif a.begins_with("--lvl="):
			lvl = float(a.substr(6))
		elif a.begins_with("--pace="):
			pace = float(a.substr(7))
	var race := Race.new()
	var parts := {"engine": lvl, "aero": lvl, "brakes": lvl, "chassis": lvl}
	var e := {"team": 0, "name": "P", "code": "P", "col": Color.ORANGE, "col2": Color.WHITE, "team_name": "T",
		"params": Data.car_params(parts), "pace": pace, "cons": 1.0, "is_player": true, "tyre": "M", "grid": 0}
	race.setup(TrackData.TRACKS[track_i], [e], {"mode": Race.QUALI, "laps": 5, "bot": true, "seed": 1})
	root.add_child(race)
	var c: Car = race.cars[0]
	var t := race.track
	var prof := c.ai.profile
	print("profile lap %.2f s, vtop %.1f km/h" % [t.profile_lap_time(prof), Data.top_speed_kmh(parts)])
	var worst: Array = []
	var off_count := 0
	var steps := 0
	var last_i := -1
	while not c.finished and steps < 60 * 300:
		race.step(Race.DT)
		steps += 1
		if c.has_meta("timing") and c.ti != last_i and c.ti % 25 == 0:
			last_i = c.ti
			var tgt := prof[c.ti]
			if absf(c.d - t.line_off[c.ti]) > 2.0 or c.surf != Track.ASPHALT:
				off_count += 1
			worst.append([c.ti, c.speed, tgt, c.d - t.line_off[c.ti], c.surf, c.slip, c.throttle, c.brake, c.steer])
	print("quali laps: ", race.quali_times)
	for w in worst:
		if absf(w[1] - w[2]) > 4.0 or absf(w[3]) > 1.5:
			print("i=%4d v=%5.1f target=%5.1f  off-line=%5.2f surf=%d slip=%.1f thr=%.2f brk=%.2f steer=%.2f" % w)
	print("samples off-line/off-track: %d of %d" % [off_count, worst.size()])
	quit()
