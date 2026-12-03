extends SceneTree
## Screenshot of a race in progress (needs a display: xvfb-run).
##   xvfb-run -a -s "-screen 0 1280x800x24" godot --rendering-driver opengl3 --path . --script res://tests/shot.gd -- --track=0 --warmup=20 --out=/tmp/x.png [--zoom=2]

var race: Race
var frames := 0
var out := "/tmp/shot.png"
var warm := 10.0
var zoom := 0.0

func _init() -> void:
	var track_i := 0
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--track="):
			track_i = int(a.substr(8))
		elif a.begins_with("--warmup="):
			warm = float(a.substr(9))
		elif a.begins_with("--out="):
			out = a.substr(6)
		elif a.begins_with("--zoom="):
			zoom = float(a.substr(7))
	race = Race.new()
	var entries: Array = []
	for k in 16:
		var lvl := 3.0 + (k % 8) * 0.6
		var parts := {"engine": lvl, "aero": lvl, "brakes": lvl, "chassis": lvl}
		var c := Color.from_hsv(k / 16.0, 0.7, 0.9)
		entries.append({"team": k / 2, "name": "D%d" % k, "code": "D%02d" % k, "col": c,
			"col2": Color.WHITE, "team_name": "T%d" % (k / 2), "params": Data.car_params(parts), "pace": 0.93 + 0.004 * (k % 8),
			"cons": 0.85, "is_player": k == 15, "tyre": "M", "plan_lap": 2, "plan_tyre": "H", "grid": k, "crew": 2})
	race.setup(TrackData.TRACKS[track_i], entries, {"mode": Race.RACE, "laps": 5, "bot": true, "seed": 3})
	root.add_child(race)
	race.cam.make_current()

func _process(delta: float) -> bool:
	frames += 1
	if frames == 2:
		var n := int(warm * 60.0)
		for k in n:
			race.step(Race.DT)
		race.cam_pos = race.follow.position
	if zoom > 0.0:
		race.cam_zoom = zoom
		race.cam.zoom = Vector2(zoom, zoom)
	if frames == 30:
		root.get_viewport().get_texture().get_image().save_png(out)
		print("saved ", out)
		quit()
	return false
