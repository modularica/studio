extends SceneTree
## Headless race test: 16 AI cars (yours too) on a circuit.
##   godot --headless --path . --script res://tests/race_test.gd -- --track=0 --laps=5

func _init() -> void:
	var track_i := 0
	var laps := 5
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--track="):
			track_i = int(a.substr(8))
		elif a.begins_with("--laps="):
			laps = int(a.substr(7))
	var race := Race.new()
	var entries: Array = []
	for k in 16:
		var lvl := 3.0 + (k % 8) * 0.6
		var parts := {"engine": lvl, "aero": lvl, "brakes": lvl, "chassis": lvl}
		entries.append({"team": k / 2, "name": "D%d" % k, "code": "D%02d" % k, "col": Color.from_hsv(k / 16.0, 0.7, 0.9),
			"col2": Color.WHITE, "team_name": "T%d" % (k / 2), "params": Data.car_params(parts), "pace": 0.93 + 0.004 * (k % 8),
			"cons": 0.85, "is_player": k == 15, "tyre": ["S", "M"][k % 2], "plan_lap": 2 + k % 2, "plan_tyre": "H", "grid": k, "crew": 2})
	race.setup(TrackData.TRACKS[track_i], entries, {"mode": Race.RACE, "laps": laps, "bot": true, "seed": 3})
	root.add_child(race)
	var t0 := Time.get_ticks_msec()
	var steps := 0
	var max_steps := 60 * 60 * 20
	while not race.ended_sent and steps < max_steps:
		race.step(Race.DT)
		steps += 1
		for e in race.events:
			match e.kind:
				"pit_in":
					print("  %5.1fs pit in  %s lap %d" % [race.time, e.car.driver, e.car.laps])
				"pit_out":
					print("  %5.1fs pit out %s stop %.2f tyre %s" % [race.time, e.car.driver, e.time, e.car.tyre])
				"leader_finished":
					print("  %5.1fs leader finished %s" % [race.time, e.car.driver])
		race.events.clear()
		if steps % (60 * 30) == 0:
			var p: Car = race.order[0]
			var stuck := 0
			for c: Car in race.cars:
				if c.speed < 3.0 and c.pit_state != 3 and not c.frozen:
					stuck += 1
			print("t=%.0f leader %s lap %d dist %.0f  slow-cars %d" % [race.time, p.driver, p.laps, p.dist, stuck])
			for c: Car in race.cars:
				if c.speed < 3.0 and c.pit_state != 3 and not c.frozen:
					var tdir := race.track.dir_at(c.s)
					var ang := rad_to_deg(Vector2.from_angle(c.heading).angle_to(tdir))
					print("    stuck %s s=%.0f (%.0f) d=%.1f pit=%d req=%s surf=%d v=%.1f thr=%.2f brk=%.2f steer=%.2f ang=%.0f" % [c.driver, c.s, race.track.s_signed(c.s), c.d, c.pit_state, c.pit_request, c.surf, c.speed, c.throttle, c.brake, c.steer, ang])
	if not race.ended_sent:
		race.finish_now()
	var r := race.results()
	print("track %s length %.0f m, %d steps in %d ms" % [race.track.info.name, race.track.length, steps, Time.get_ticks_msec() - t0])
	for row in r.rows:
		print("%2d %-4s grid %2d  %s  best %s  stops %d  pen %.0f  lapped %d" % [row.pos, row.code, row.grid, Data.lap_time(row.time), Data.lap_time(row.best), row.stops, row.penalty, row.lapped])
	quit()
