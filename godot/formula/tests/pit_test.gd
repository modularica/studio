extends SceneTree
## Your own pit stop: the race asks for the pit game, the game answers, the
## car leaves with new tyres.
##   godot --headless --path . --script res://tests/pit_test.gd

func _init() -> void:
	var race := Race.new()
	var entries: Array = []
	for k in 4:
		var parts := {"engine": 5, "aero": 5, "brakes": 5, "chassis": 5}
		entries.append({"team": k, "name": "D%d" % k, "code": "D%d" % k, "col": Color.ORANGE, "col2": Color.WHITE,
			"team_name": "T", "params": Data.car_params(parts), "pace": 0.95, "cons": 0.9, "is_player": k == 0,
			"tyre": "M", "plan_lap": 9, "plan_tyre": "H", "grid": k, "crew": 3})
	race.setup(TrackData.TRACKS[2], entries, {"mode": Race.RACE, "laps": 3, "bot": false, "seed": 5})
	race.autodrive = true
	root.add_child(race)
	var p: Car = race.player
	var asked := false
	var t_ask := 0.0
	for k in 60 * 60 * 6:
		race.step(Race.DT)
		if race.phase == Race.GO and p.laps == 0 and race.track.s_signed(p.s) > 300.0 and not p.pit_request:
			p.pit_request = true
			p.pit_next = "S"
			print("%.1fs: box requested" % race.time)
		for e in race.events:
			if e.kind == "minigame":
				asked = true
				t_ask = race.clock
				print("%.1fs: pit game, base %.2f s, crew %d" % [race.time, e.base, e.level])
			elif e.kind == "pit_out" and e.car == p:
				print("%.1fs: out, stop %.2f s, tyre %s" % [race.time, e.time, p.tyre])
		race.events.clear()
		if asked and race.pit_minigame and race.clock - t_ask > 2.6:
			race.minigame_done(0.5)
		if race.ended_sent:
			break
	print("finished=%s laps=%d stops=%d used=%s" % [p.finished, p.laps, p.stops, p.used.keys()])
	quit()
