extends Node
## Backmarker: you own a small formula team at the back of the grid and you
## drive car one yourself. This node runs the screens, the race weekend,
## saving, sound and the test flags.

const SAVE_KEY := "formula.career"
const SETTINGS_KEY := "formula.settings"
const QCAL := 1.012       # profile lap time -> a clean lap (tests/lap_probe.gd)

var career := Career.new()
var has_save := false
var settings := {"line": "full", "abs": true, "tc": true, "steer": true, "length": "normal",
	"zoom": "normal", "sound": true, "rivals": "easy", "graphics": "high"}
var race: Race
var hud: RaceHud
var menus: Menus
var hud_layer: CanvasLayer
var menu_layer: CanvasLayer
var weekend := {}
var state := "title"
var snd := {}
const ENGINE_RPM := [4500.0, 7500.0, 9500.0, 11500.0, 13500.0]
var engine_layers: Array = []     # your engine: one loop per rev range
var others: Array = []            # the two nearest other cars
var loops := {}                   # wind, gravel, grass, kerb, squeal, crowd
var engine_bus := -1
var _last_gear := 1
var _pop_t := 0.0
var _last_thr := 0.0
var pool: Array = []
var rng := RandomNumberGenerator.new()

# test flags
var shot_path := ""
var shot_frame := 90
var test_screen := ""
var frame := 0
var warmup := 0.0
var test_bot := false
var test_track := -1
var test_autodrive := false
var test_guided := false
var cards_open := 0           # engineer's cards on screen (the race waits)
var test_races := 0
var test_card := ""
var sim_races := 0


func _ready() -> void:
	rng.randomize()
	_parse_args()
	_setup_input()
	_load_settings()
	_setup_sound()
	hud_layer = CanvasLayer.new()
	hud_layer.layer = 5
	add_child(hud_layer)
	menu_layer = CanvasLayer.new()
	menu_layer.layer = 10
	add_child(menu_layer)
	menus = Menus.new()
	menu_layer.add_child(menus)
	menus.setup(self)
	_load_career()
	if sim_races > 0:
		_simulate(sim_races)
		return
	if test_screen != "":
		_test_screen(test_screen)
		return
	go_title()


func _parse_args() -> void:
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--shot="):
			shot_path = a.substr(7)
		elif a.begins_with("--frame="):
			shot_frame = int(a.substr(8))
		elif a.begins_with("--screen="):
			test_screen = a.substr(9)
		elif a.begins_with("--warmup="):
			warmup = float(a.substr(9))
		elif a == "--bot":
			test_bot = true
		elif a == "--autodrive":
			test_autodrive = true
		elif a == "--low":
			settings["graphics"] = "low"
		elif a == "--guided":
			test_guided = true
		elif a.begins_with("--races="):
			test_races = int(a.substr(8))
		elif a.begins_with("--card="):
			test_card = a.substr(7)
		elif a.begins_with("--sim="):
			sim_races = int(a.substr(6))
		elif a == "--touch":
			settings["force_touch"] = true
		elif a.begins_with("--seed="):
			rng.seed = int(a.substr(7))
		elif a.begins_with("--track="):
			test_track = int(a.substr(8))


func _setup_input() -> void:
	var keys := {
		"gas": [KEY_W, KEY_UP], "brake": [KEY_S, KEY_DOWN], "left": [KEY_A, KEY_LEFT],
		"right": [KEY_D, KEY_RIGHT], "pause": [KEY_ESCAPE, KEY_P], "box": [KEY_B],
		"tyre1": [KEY_1], "tyre2": [KEY_2], "tyre3": [KEY_3], "pit_gun": [KEY_SPACE, KEY_ENTER],
	}
	for a in keys:
		if not InputMap.has_action(a):
			InputMap.add_action(a, 0.12)
		for k in keys[a]:
			var e := InputEventKey.new()
			e.physical_keycode = k
			InputMap.action_add_event(a, e)
	var axes := [["gas", JOY_AXIS_TRIGGER_RIGHT, 1.0], ["brake", JOY_AXIS_TRIGGER_LEFT, 1.0],
		["left", JOY_AXIS_LEFT_X, -1.0], ["right", JOY_AXIS_LEFT_X, 1.0]]
	for ax in axes:
		var e := InputEventJoypadMotion.new()
		e.axis = ax[1]
		e.axis_value = ax[2]
		InputMap.action_add_event(ax[0], e)
	for bt in [["pit_gun", JOY_BUTTON_A], ["box", JOY_BUTTON_Y], ["pause", JOY_BUTTON_START],
			["gas", JOY_BUTTON_RIGHT_SHOULDER], ["brake", JOY_BUTTON_LEFT_SHOULDER],
			["tyre1", JOY_BUTTON_DPAD_LEFT], ["tyre2", JOY_BUTTON_DPAD_UP], ["tyre3", JOY_BUTTON_DPAD_RIGHT]]:
		var e := InputEventJoypadButton.new()
		e.button_index = bt[1]
		InputMap.action_add_event(bt[0], e)


# --- saving -------------------------------------------------------------------

func _store(key: String, file: String, txt: String) -> void:
	if OS.has_feature("web"):
		JavaScriptBridge.eval("try{localStorage.setItem('%s', %s)}catch(e){}" % [key, JSON.stringify(txt)], true)
	else:
		var f := FileAccess.open("user://" + file, FileAccess.WRITE)
		if f:
			f.store_string(txt)


func _fetch(key: String, file: String) -> String:
	if OS.has_feature("web"):
		var v = JavaScriptBridge.eval("(function(){try{return localStorage.getItem('%s')||''}catch(e){return ''}})()" % key, true)
		return str(v) if v != null else ""
	if FileAccess.file_exists("user://" + file):
		return FileAccess.get_file_as_string("user://" + file)
	return ""


func save() -> void:
	if sim_races > 0 and test_screen == "":
		return
	_store(SAVE_KEY, "career.json", JSON.stringify(career.to_dict()))
	has_save = true


func _load_career() -> void:
	var txt := _fetch(SAVE_KEY, "career.json")
	if txt == "":
		return
	var d = JSON.parse_string(txt)
	if d is Dictionary:
		var c := Career.new()
		if c.from_dict(d):
			career = c
			has_save = true


func save_settings() -> void:
	_store(SETTINGS_KEY, "settings.json", JSON.stringify(settings))
	_apply_sound()


func _load_settings() -> void:
	if test_screen != "" or sim_races > 0:
		return
	var txt := _fetch(SETTINGS_KEY, "settings.json")
	if txt == "":
		return
	var d = JSON.parse_string(txt)
	if d is Dictionary:
		for k in d:
			settings[k] = d[k]


func note(text: String) -> void:
	if OS.has_feature("web"):
		JavaScriptBridge.eval("window.Hesap && Hesap.not && Hesap.not(%s)" % JSON.stringify(text), true)


func feedback(where: String) -> void:
	if OS.has_feature("web"):
		JavaScriptBridge.eval("window.Hesap && Hesap.nasildi && Hesap.nasildi({oyun: 'formula', yer: '%s'})" % where, true)


# --- sound --------------------------------------------------------------------

func _setup_sound() -> void:
	var names := ["beep", "go", "gun", "bump", "click", "buy", "lap", "cheer", "pop0", "pop1", "pop2", "shift"]
	var loop_names := ["wind", "gravel", "grass", "kerb", "squeal", "crowd"]
	for r: float in ENGINE_RPM:
		loop_names.append("eng_%d" % int(r))
	for n in names + loop_names:
		snd[n] = load("res://sfx/%s.wav" % n)
	for n in loop_names:
		var st: AudioStreamWAV = snd[n]
		st.loop_mode = AudioStreamWAV.LOOP_FORWARD
		st.loop_begin = 0
		st.loop_end = int(st.get_length() * float(st.mix_rate))
	# engines go through a low-pass that opens with the throttle
	engine_bus = AudioServer.bus_count
	AudioServer.add_bus(engine_bus)
	AudioServer.set_bus_name(engine_bus, "Engine")
	AudioServer.set_bus_send(engine_bus, "Master")
	var lpf := AudioEffectLowPassFilter.new()
	lpf.cutoff_hz = 6000.0
	lpf.resonance = 0.6
	AudioServer.add_bus_effect(engine_bus, lpf)
	for r: float in ENGINE_RPM:
		engine_layers.append(_loop_player(snd["eng_%d" % int(r)], "Engine"))
	for k in 2:
		others.append(_loop_player(snd["eng_9500"], "Master"))
	for n in ["wind", "gravel", "grass", "kerb", "squeal", "crowd"]:
		loops[n] = _loop_player(snd[n], "Master")
	for k in 10:
		var p := AudioStreamPlayer.new()
		add_child(p)
		pool.append(p)
	_apply_sound()


func _loop_player(stream: AudioStream, bus: String) -> AudioStreamPlayer:
	var p := AudioStreamPlayer.new()
	p.stream = stream
	p.volume_db = -80.0
	p.bus = bus
	add_child(p)
	return p


func _apply_sound() -> void:
	AudioServer.set_bus_mute(0, not bool(settings.get("sound", true)))


func sfx_play(n: String, vol := 0.0, pitch := 1.0) -> void:
	for p: AudioStreamPlayer in pool:
		if not p.playing:
			p.stream = snd[n]
			p.volume_db = vol
			p.pitch_scale = pitch
			p.play()
			return


func _all_loops() -> Array:
	return engine_layers + others + loops.values()


## Volume that moves smoothly (dB, but faded in linear terms).
func _fade(p: AudioStreamPlayer, db: float, delta: float, rate := 10.0) -> void:
	var cur := db_to_linear(p.volume_db)
	var want := db_to_linear(db) if db > -79.0 else 0.0
	cur = lerpf(cur, want, 1.0 - exp(-delta * rate))
	p.volume_db = linear_to_db(maxf(cur, 0.0001))


func _engine_rpm(c: Car) -> float:
	if c.frozen or c.pit_state == 3:
		return 4300.0 + c.throttle * 6500.0 + (0.0 if c.throttle > 0.05 else 180.0 * sin(Time.get_ticks_msec() * 0.009))
	if c.pit_state >= 2:
		return 6200.0 + c.rpm * 2000.0
	return 6600.0 + c.rpm * 5900.0


func _engine_sound(delta: float) -> void:
	var live := race != null and race.player != null and not race.paused and state != "title" and not race.ended_sent
	if not live:
		for p: AudioStreamPlayer in _all_loops():
			_fade(p, -80.0, delta, 8.0)
			if p.playing and p.volume_db < -70.0:
				p.stop()
		return
	for p: AudioStreamPlayer in _all_loops():
		if not p.playing:
			p.play()
	var c := race.player
	# your engine: the two loops either side of the revs, each bent a little
	var rpm := _engine_rpm(c)
	var thr := c.throttle
	var on := 1.0 if thr > 0.05 else 0.0
	for k in engine_layers.size():
		var p: AudioStreamPlayer = engine_layers[k]
		var r0: float = ENGINE_RPM[k]
		var w := 0.0
		var lr := log(rpm)
		if k > 0 and rpm <= r0 and rpm > ENGINE_RPM[k - 1]:
			w = (lr - log(ENGINE_RPM[k - 1])) / (log(r0) - log(ENGINE_RPM[k - 1]))
		elif k < ENGINE_RPM.size() - 1 and rpm > r0 and rpm < ENGINE_RPM[k + 1]:
			w = 1.0 - (lr - log(r0)) / (log(ENGINE_RPM[k + 1]) - log(r0))
		elif (k == 0 and rpm <= r0) or (k == ENGINE_RPM.size() - 1 and rpm >= r0):
			w = 1.0
		p.pitch_scale = clampf(rpm / r0, 0.5, 2.0)
		var vol := -8.0 if on > 0.0 else -15.0
		_fade(p, vol + linear_to_db(maxf(sqrt(w), 0.001)) if w > 0.001 else -80.0, delta, 18.0)
	var lpf: AudioEffectLowPassFilter = AudioServer.get_bus_effect(engine_bus, 0)
	var want_cut := lerpf(1600.0, 7000.0, clampf(thr, 0.0, 1.0)) if not c.frozen else lerpf(2200.0, 6000.0, thr)
	lpf.cutoff_hz = lerpf(lpf.cutoff_hz, want_cut, 1.0 - exp(-delta * 12.0))
	# gear changes and crackles when you lift at high revs
	if c.gear != _last_gear and not c.frozen:
		if c.gear > _last_gear:
			sfx_play("shift", -20.0, rng.randf_range(0.95, 1.05))
		_last_gear = c.gear
	_pop_t -= delta
	if thr < 0.05 and c.rpm > 0.45 and c.speed > 25.0 and _pop_t <= 0.0:
		if _last_thr > 0.5 or rng.randf() < 0.35:
			sfx_play("pop%d" % (rng.randi() % 3), -17.0 + rng.randf_range(-3, 2), rng.randf_range(0.85, 1.15))
		_pop_t = rng.randf_range(0.06, 0.25)
	_last_thr = thr
	# air, surfaces, tyres
	var v := c.speed
	var wind: AudioStreamPlayer = loops.wind
	wind.pitch_scale = clampf(0.75 + v / 120.0, 0.75, 1.5)
	_fade(wind, lerpf(-40.0, -15.0, clampf((v - 15.0) / 70.0, 0.0, 1.0)) if v > 12.0 else -80.0, delta)
	var off := c.surf == Track.GRASS or c.surf == Track.GRAVEL
	_fade(loops.gravel, lerpf(-24.0, -8.0, clampf(v / 40.0, 0.0, 1.0)) if c.surf == Track.GRAVEL and v > 3.0 else -80.0, delta, 14.0)
	_fade(loops.grass, lerpf(-26.0, -11.0, clampf(v / 40.0, 0.0, 1.0)) if c.surf == Track.GRASS and v > 3.0 else -80.0, delta, 14.0)
	var kerb: AudioStreamPlayer = loops.kerb
	kerb.pitch_scale = clampf(v / 34.0, 0.5, 2.2)
	_fade(kerb, -12.0 if c.surf == Track.KERB and v > 8.0 else -80.0, delta, 20.0)
	var sl := clampf((c.slip - 2.2) / 6.0, 0.0, 1.0)
	if c.lock > 0.0 or c.spin > 0.3:
		sl = maxf(sl, 0.85)
	if off or v < 5.0:
		sl = 0.0
	var sq: AudioStreamPlayer = loops.squeal
	sq.pitch_scale = clampf(0.9 + v / 300.0, 0.9, 1.2)
	_fade(sq, lerpf(-30.0, -13.0, sl) if sl > 0.02 else -80.0, delta, 14.0)
	# the crowd, louder near the stands by the start
	var near_start := absf(race.track.s_signed(c.s)) < 260.0
	_fade(loops.crowd, -24.0 if near_start else -34.0, delta, 1.5)
	# the two nearest other cars: their engines, with a little Doppler
	var near: Array = []
	for o: Car in race.cars:
		if o == c:
			continue
		near.append([o.position.distance_squared_to(c.position), o])
	near.sort_custom(func(a: Array, b: Array) -> bool: return a[0] < b[0])
	for k in others.size():
		var p: AudioStreamPlayer = others[k]
		if k >= near.size():
			_fade(p, -80.0, delta)
			continue
		var o: Car = near[k][1]
		var d := sqrt(float(near[k][0]))
		var dir := (o.position - c.position) / maxf(d, 0.1)
		var closing := (c.vel - o.vel).dot(dir)
		var orpm := _engine_rpm(o)
		p.pitch_scale = clampf(orpm / 9500.0 * (1.0 + closing / 340.0), 0.5, 2.0)
		var vol := lerpf(-9.0, -42.0, clampf(d / 90.0, 0.0, 1.0)) + (0.0 if o.throttle > 0.05 else -6.0)
		_fade(p, vol, delta, 8.0)
	if c.bump > 2.5:
		sfx_play("bump", lerpf(-16.0, -3.0, clampf(c.bump / 15.0, 0.0, 1.0)), rng.randf_range(0.9, 1.1))
	c.bump = 0.0


# --- screens ------------------------------------------------------------------

func _end_race() -> void:
	if hud:
		hud.queue_free()
		hud = null
	if race:
		race.queue_free()
		race = null
	get_tree().paused = false


func _start_attract() -> void:
	_end_race()
	race = Race.new()
	add_child(race)
	var entries: Array = []
	var lv := 2
	for k in 7:
		var r: Dictionary = Data.RIVALS[lv][k]
		var p := Data.car_params({"engine": 16, "aero": 16, "brakes": 16, "chassis": 16})
		for j in 2:
			entries.append({"team": k + 1, "id": "a%d" % (k * 2 + j), "name": "", "code": "", "col": Color(r.c),
				"col2": Color(r.c2), "team_name": r.name, "params": p, "pace": 0.93 + rng.randf() * 0.05,
				"cons": 0.9, "grid": k * 2 + j, "tyre": "M"})
	var t := rng.randi() % TrackData.TRACKS.size()
	race.setup(TrackData.TRACKS[t], entries, {"mode": Race.ATTRACT, "laps": 99, "seed": rng.randi()})
	for k in 240:
		race.step(Race.DT)


func go_title() -> void:
	state = "title"
	_start_attract()
	var summary := ""
	if has_save:
		summary = "%s  ·  %s  ·  Season %d, round %d" % [career.team_name, career.lg().name, career.season, career.round + 1]
	menus.show_title(has_save, summary)


func continue_career() -> void:
	_route()


func _route() -> void:
	match career.stage:
		"pick_mate":
			_end_race()
			state = "menu"
			menus.show_pick_mate(career, career.mate.is_empty())
		"pick_sponsors":
			_end_race()
			state = "menu"
			menus.show_pick_sponsors(career)
		"season_end":
			_end_race()
			state = "menu"
			menus.show_season_end(career, career.season_summary())
			if career.guided:
				guide_card("season", func(_c: String): pass)
		_:
			go_hq()


func new_career() -> void:
	_end_race()
	state = "menu"
	menus._sel = {}
	menus.show_start_choice()


func start_choice(guided: bool) -> void:
	menus._sel = {"guided": guided}
	menus.show_new_team()


func team_chosen(nm: String, col: String) -> void:
	career = Career.new()
	var guided := bool(menus._sel.get("guided", false))
	career.new_game(nm, col, guided)
	save()
	note("New team: %s%s" % [nm, " · guided" if guided else ""])
	_route()


func is_touch() -> bool:
	return DisplayServer.is_touchscreen_available() or bool(settings.get("force_touch", false))


## The engineer's card `key`, once per career (`force` shows it again);
## `then` gets the button pressed ("ok" or "second", "" when skipped).
func guide_card(key: String, then: Callable, parent: Control = null, second := "") -> void:
	if career == null or career.seen.has(key):
		then.call("")
		return
	career.seen[key] = true
	save()
	var host: Control = parent if parent != null else menus
	var card: Guide.Card = Guide.card(host, key, is_touch(), second)
	cards_open += 1
	card.tree_exiting.connect(func(): cards_open = maxi(cards_open - 1, 0))
	card.closed.connect(func(choice: String): then.call(choice))


## Several cards one after another.
func guide_cards(keys: Array, then: Callable, parent: Control = null) -> void:
	if keys.is_empty():
		then.call("")
		return
	var rest := keys.slice(1)
	guide_card(keys[0], func(_c: String): guide_cards(rest, then, parent), parent)


func mate_chosen(d: Dictionary) -> void:
	career.sign_mate(d)
	career.stage = "pick_sponsors"
	save()
	_route()


func sponsors_chosen(a: Dictionary, b: Dictionary) -> void:
	var sa := a.duplicate()
	var sb := b.duplicate()
	sa.met = 0
	sb.met = 0
	career.sponsors = [sa, sb]
	career.stage = "hq"
	save()
	note("Season %d · %s" % [career.season, career.lg().name])
	go_hq("overview")


func go_hq(t := "") -> void:
	_end_race()
	state = "menu"
	# the guided first season: what opens after each race, with its card
	var fresh := career.refresh_unlocks()
	if not fresh.is_empty():
		save()
	menus.show_hq(career, t)
	if not career.guided:
		return
	var steps: Array = []
	if not career.seen.has("welcome"):
		steps.append(["welcome", "overview"])
	for f: String in ["car", "sponsors", "crew", "drivers"]:
		if fresh.has(f) or (career.has(f) and not career.seen.has(f) and career.season == 1):
			steps.append([f, {"car": "car", "sponsors": "sponsors", "crew": "crew", "drivers": "drivers"}[f]])
	_hq_steps(steps)


func _hq_steps(steps: Array) -> void:
	if steps.is_empty():
		return
	var st: Array = steps[0]
	var rest := steps.slice(1)
	var second := "I KNOW F1: OPEN EVERYTHING" if st[0] == "welcome" else ""
	guide_card(st[0], func(choice: String):
		if choice == "second":
			career.guided = false
			save()
			menus.show_hq(career, "overview")
			return
		menus.show_hq(career, st[1])
		_hq_steps(rest), null, second)


func race_laps(c: Career) -> int:
	var base: int = Data.LEAGUES[c.league].laps
	# the guide's first two races are short
	if c.guided and c.season == 1 and c.races < 2:
		return 3 + c.races
	match str(settings.get("length", "normal")):
		"short":
			return maxi(base - 2, 3)
		"long":
			return base + 3
	return base


# --- race weekend -------------------------------------------------------------

func start_weekend() -> void:
	_end_race()
	state = "menu"
	career.refresh_unlocks()
	var laps := race_laps(career)
	weekend = {"track": career.track_index() if test_track < 0 else test_track, "laps": laps}
	var t := Track.new()
	t.build_light(TrackData.TRACKS[weekend.track])
	var entries := career.entries()
	_rival_pace(entries)
	var times := {}
	for e in entries:
		var v := t.speed_profile(e.params, float(e.pace) * float(Data.TYRES["S"].grip))
		var lt := t.profile_lap_time(v) * QCAL
		if e.get("is_player", false):
			weekend["player_est"] = lt
		else:
			lt *= 1.0 + rng.randfn(0.0, 0.004)
		times[e.id] = lt
	t.free()
	weekend["times"] = times
	weekend["entries"] = entries
	var g := _grid(weekend.player_est)
	var me := 0
	for k in g.size():
		if g[k].id == "you":
			me = k + 1
	var expect := "around P%d" % me if me > 0 else "-"
	menus.show_briefing(career, laps, expect)
	if career.has("quali"):
		guide_card("quali", func(_c: String): pass)


## No qualifying yet (guided first race): everyone else on their times, you last.
func race_from_back() -> void:
	weekend["grid"] = _grid(1e9)
	weekend["my_time"] = 0.0
	if career.has("tyres"):
		show_strategy()
	else:
		start_race()


func _rival_pace(entries: Array) -> void:
	var k: float = Data.RIVAL_PACE.get(str(settings.get("rivals", "easy")), 1.0)
	for e in entries:
		if not e.get("is_player", false) and not e.get("is_mate", false):
			e.pace = float(e.pace) * k


func _grid(my_time: float) -> Array:
	var rows: Array = []
	for e in weekend.entries:
		var tt: float = my_time if e.get("is_player", false) else float(weekend.times[e.id])
		rows.append({"id": e.id, "name": e.name, "team_name": e.team_name, "col": e.col, "time": tt,
			"is_mate": e.get("is_mate", false)})
	rows.sort_custom(func(a, b): return a.time < b.time)
	return rows


func start_quali() -> void:
	_end_race()
	state = "quali"
	menus.hide_all()
	var e: Dictionary = career.entries()[0]
	e["tyre"] = "S"
	e["grid"] = 0
	race = Race.new()
	add_child(race)
	race.setup(TrackData.TRACKS[weekend.track], [e], {"mode": Race.QUALI, "laps": weekend.laps,
		"settings": settings, "bot": test_bot, "seed": rng.randi()})
	race.ended.connect(_on_quali_end)
	_make_hud()
	note("Qualifying · %s" % TrackData.TRACKS[weekend.track].name)


func skip_quali() -> void:
	_quali_done(float(weekend.player_est) * 1.012)


func _on_quali_end(res: Dictionary) -> void:
	var best := 0.0
	for t in res.quali:
		if best == 0.0 or t < best:
			best = t
	if best == 0.0:
		best = float(weekend.player_est) * 1.04
	call_deferred("_quali_done", best)


func _quali_done(my_time: float) -> void:
	_end_race()
	state = "menu"
	var g := _grid(my_time)
	weekend["grid"] = g
	weekend["my_time"] = my_time
	menus.show_grid(career, g, my_time)


func show_strategy() -> void:
	var laps: int = weekend.laps
	var p := Data.car_params(career.parts)
	var life := {}
	for t: String in ["S", "M", "H"]:
		life[t] = 0.72 * 0.6 * laps / (float(Data.TYRES[t].wear) * float(p.wear) * 0.9)
	if not weekend.has("plans"):
		weekend["plans"] = _plans(laps, life)
	if not weekend.has("plan"):
		var best: Dictionary = weekend.plans[0]
		weekend["plan"] = {"you": {"tyre": best.tyre, "lap": best.lap, "next": best.next},
			"mate": {"tyre": best.tyre, "lap": best.lap, "next": best.next}}
	menus.show_strategy(career, laps, weekend.plan, life, weekend.plans)
	if career.guided:
		guide_cards(["tyres", "rule", "strategy"], func(_c: String): pass)


## Ready-made one-stop plans, best first: for each pair of tyres the best
## lap to stop, from lap times on each tyre and how they wear.
func _plans(laps: int, life: Dictionary) -> Array:
	var t := Track.new()
	t.build_light(TrackData.TRACKS[weekend.track])
	var e: Dictionary = career.entries()[0]
	var lt := {}
	for c: String in ["S", "M", "H"]:
		lt[c] = t.profile_lap_time(t.speed_profile(e.params, float(e.pace) * float(Data.TYRES[c].grip))) * QCAL
	t.free()
	var pairs := [["M", "H", "Safe", "Mediums first, then hards that last to the end."],
		["S", "H", "Fast start", "Softs to pass cars early, then hards to the end."],
		["H", "M", "Long first stint", "Hards first, quicker mediums for the last laps."],
		["S", "M", "Attack", "The two fastest tyres. Will they last?"]]
	var out: Array = []
	for pr: Array in pairs:
		var best_l := 1
		var best_t := INF
		for l in range(1, laps):
			var tt := _stint(lt[pr[0]], l, life[pr[0]]) + _stint(lt[pr[1]], laps - l, life[pr[1]])
			if tt < best_t:
				best_t = tt
				best_l = l
		out.append({"tyre": pr[0], "next": pr[1], "lap": best_l, "name": pr[2], "why": pr[3], "time": best_t})
	out.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return a.time < b.time)
	for o: Dictionary in out:
		o["delta"] = float(o.time) - float(out[0].time)
	return out


## Time for `n` laps on one set: grip falls as the tyre wears (like
## Car.tyre_grip), and fast once it is past its life.
func _stint(lap: float, n: int, life: float) -> float:
	var tt := 0.0
	for k in n:
		var w := (float(k) + 0.5) / maxf(life, 0.1) * 0.72
		var g := 1.0 - 0.085 * w if w < 0.72 else maxf(1.0 - 0.0612 - 0.62 * (w - 0.72), 0.6)
		tt += lap / sqrt(g)
	return tt


func start_race() -> void:
	_end_race()
	state = "race"
	menus.hide_all()
	var entries := career.entries()
	var grid_pos := {}
	for k in weekend.grid.size():
		grid_pos[weekend.grid[k].id] = k
	var stops := career.has("tyres")
	if not stops:
		# no pit stops yet: everyone on mediums to the flag
		weekend["plan"] = {"you": {"tyre": "M", "lap": 99, "next": "M"}, "mate": {"tyre": "M", "lap": 99, "next": "M"}}
	var plan: Dictionary = weekend.plan
	var r2 := RandomNumberGenerator.new()
	r2.seed = rng.randi()
	for e in entries:
		e["grid"] = grid_pos.get(e.id, 15)
		var pl: Dictionary
		if e.get("is_player", false):
			pl = plan.you
		elif e.get("is_mate", false):
			pl = plan.mate
		elif not stops:
			pl = {"tyre": "M", "lap": 99, "next": "M"}
		else:
			var ap := career.ai_plan(weekend.laps, r2)
			pl = {"tyre": ap.tyre, "lap": ap.lap, "next": ap.next}
		e["tyre"] = pl.tyre
		# the AI asks to come in once it has done plan_lap laps and stops at the
		# end of the next one; your teammate's plan says "stop after lap N"
		e["plan_lap"] = maxi(int(pl.lap) - 1, 0) if e.get("is_mate", false) else pl.lap
		e["plan_tyre"] = pl.next
	_rival_pace(entries)
	race = Race.new()
	add_child(race)
	race.setup(TrackData.TRACKS[weekend.track], entries, {"mode": Race.RACE, "laps": weekend.laps,
		"settings": settings, "bot": test_bot, "seed": rng.randi(), "stops": stops})
	race.player.pit_next = plan.you.next
	race.ended.connect(_on_race_end)
	_make_hud()
	hud.tips = career.guided and career.season == 1
	# before the lights: how to drive (everyone, once), the first race, tyres
	var cards: Array = ["drive"]
	if career.guided:
		cards.append("race1")
		if stops:
			cards.append("tyrebox")
	var todo: Array = []
	for k: String in cards:
		if not career.seen.has(k):
			todo.append(k)
	if not todo.is_empty() and not test_bot and sim_races == 0:
		race.paused = true
		guide_cards(todo, func(_c: String):
			if race:
				race.paused = false, hud)
	note("Race · %s · grid P%d" % [TrackData.TRACKS[weekend.track].name, race.player.grid + 1])


func _make_hud() -> void:
	hud = RaceHud.new()
	hud_layer.add_child(hud)
	hud.setup(race, settings)
	hud.pause_pressed.connect(pause)
	hud.minigame_finished.connect(func(extra): race.minigame_done(extra))
	hud.gun.connect(func(): sfx_play("gun", -4.0, rng.randf_range(0.95, 1.1)))


func _on_race_end(res: Dictionary) -> void:
	call_deferred("_race_done", res)


func _race_done(res: Dictionary) -> void:
	if sim_races > 0:
		return
	if race and race.has_meta("retired"):
		# retired: you drop to the back
		var rows: Array = res.rows
		var me := {}
		for row in rows:
			if row.is_player:
				me = row
		rows.erase(me)
		rows.append(me)
		for k in rows.size():
			rows[k].pos = k + 1
	var rep := career.apply_race(res)
	save()
	var me_pos := int(rep.pos)
	note("%s · %s · P%d (grid P%d) · teammate P%d · %s" % [career.lg().name, TrackData.TRACKS[weekend.track].name,
		me_pos, int(weekend.get("grid_pos", 0)) if weekend.has("grid_pos") else _grid_pos_of("you"), int(rep.mate_pos), Data.money(float(rep.net))])
	_end_race()
	state = "results"
	menus.show_results(career, res, rep)
	if career.guided:
		guide_card("points", func(_c: String): pass)


func _grid_pos_of(id: String) -> int:
	if not weekend.has("grid"):
		return 0
	for k in weekend.grid.size():
		if weekend.grid[k].id == id:
			return k + 1
	return 0


func after_results() -> void:
	weekend = {}
	if career.stage == "season_end":
		_route()
	else:
		go_hq("overview")


func next_season() -> void:
	var sm := career.next_season()
	save()
	note("Season %d over · team %s%s" % [career.season - 1, Data.ordinal(int(sm.pos)), " · promoted" if sm.up else ""])
	_route()


func pause() -> void:
	if race == null or state == "title" or race.paused:
		return
	if race.pit_minigame:
		return
	race.paused = true
	if hud:
		hud.release_touches()
	menus.show_pause(race.mode)


func resume() -> void:
	if race:
		race.paused = false
	menus.hide_all()


func abort_session() -> void:
	if race == null:
		return
	race.paused = false
	menus.hide_all()
	if race.mode == Race.RACE:
		race.set_meta("retired", true)
	race.finish_now()


func _unhandled_input(event: InputEvent) -> void:
	if cards_open > 0:
		return
	if event.is_action_pressed("pause"):
		if race and (state == "quali" or state == "race"):
			if race.paused:
				resume()
			else:
				pause()
	if race and hud and state == "race" and not race.paused:
		if event.is_action_pressed("box"):
			hud.toggle_box()
		for k in 3:
			if event.is_action_pressed("tyre%d" % (k + 1)) and race.player:
				race.player.pit_next = ["S", "M", "H"][k]


func _process(delta: float) -> void:
	frame += 1
	_engine_sound(delta)
	if race and hud:
		for e in race.events:
			_event(e)
		race.events.clear()
	elif race:
		race.events.clear()
	if OS.get_cmdline_user_args().has("--perf") and frame % 30 == 0:
		print("frame %d  fps %.1f  process %.2f ms  draw calls %d  objects %d  prims %d" % [frame, Performance.get_monitor(Performance.TIME_FPS), Performance.get_monitor(Performance.TIME_PROCESS) * 1000.0, Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME), Performance.get_monitor(Performance.RENDER_TOTAL_OBJECTS_IN_FRAME), Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME)])
	if shot_path != "" and frame == shot_frame:
		get_viewport().get_texture().get_image().save_png(shot_path)
		print("shot ", shot_path)
		get_tree().quit()


func _event(e: Dictionary) -> void:
	match e.kind:
		"light":
			sfx_play("beep", -6.0)
		"go":
			sfx_play("go", -4.0)
			hud.say("Lights out!", 1.6)
		"lap":
			sfx_play("lap", -10.0)
			if e.best:
				hud.say("Lap %d: %s  ·  your best" % [e.lap, Data.lap_time(e.time)], 2.6)
			var plan_lap: int = weekend.get("plan", {}).get("you", {}).get("lap", 0)
			if race.stops and race.player and race.player.stops == 0 and race.player.laps + 1 == plan_lap and not race.player.pit_request:
				hud.say("Plan says: box this lap. Press B.", 4.0)
				if career.guided and not career.seen.has("box") and not test_bot:
					race.paused = true
					guide_card("box", func(_c: String):
						if race:
							race.paused = false, hud)
		"quali_lap":
			sfx_play("lap", -8.0)
			hud.say("Lap %d: %s" % [e.n, Data.lap_time(e.time)], 3.0)
		"pit_in":
			if e.car == race.player:
				hud.say("Pit lane. Limiter on.", 2.0)
			elif e.car.is_mate:
				hud.say("%s is in the pits." % e.car.driver.split(" ")[0], 2.5)
		"minigame":
			if not career.seen.has("pitgame") and not test_bot:
				race.paused = true
				guide_card("pitgame", func(_c: String):
					if race:
						race.paused = false
						hud.start_minigame(e.base, e.level), hud)
			else:
				hud.start_minigame(e.base, e.level)
		"pit_out":
			if e.car == race.player:
				hud.say("Stop: %.1f s. Go go go!" % e.time, 2.4)
		"finished":
			sfx_play("cheer", -6.0)
			hud.say("Chequered flag! P%d" % race.position_of(race.player), 3.0)
		"leader_finished":
			if e.car != race.player:
				hud.say("%s has won. Finish this lap." % e.car.driver, 3.0)


# --- tests --------------------------------------------------------------------

func _demo_career() -> void:
	career = Career.new()
	if test_guided:
		# a guided first season after `test_races` races
		career.new_game("Uzi Racing", "f08a24", true)
		career.races = test_races
		career.round = test_races
		if test_races > 0:
			career.seen["welcome"] = true
			career.seen["drive"] = true
			career.seen["race1"] = true
			career.seen["points"] = true
		return
	career.new_game("Uzi Racing", "f08a24")
	career.sign_mate(career.market[0])
	career.sponsors = [career.offers[0][1], career.offers[1][0]]
	career.stage = "hq"
	# screenshots without the engineer's cards
	for k: String in Guide.TOPICS:
		career.seen[k] = true


func _test_screen(scr: String) -> void:
	_demo_career()
	match scr:
		"title":
			has_save = true
			go_title()
		"settings":
			go_title()
			menus.show_settings(func(): pass)
		"start":
			new_career()
		"team":
			start_choice(test_guided)
		"guide":
			menus.show_guide(career if test_guided else null, func(): pass, false, test_card)
		"card":
			go_hq()
			Guide.card(menus, test_card if test_card != "" else "tyres", is_touch(), "I KNOW F1: OPEN EVERYTHING" if test_card == "welcome" else "")
		"mate":
			career.stage = "pick_mate"
			career.mate = {}
			_route()
		"sponsors":
			career.stage = "pick_sponsors"
			_route()
		"hq", "car", "crew", "drivers", "sponsors_tab", "standings":
			var tabmap := {"hq": "overview", "sponsors_tab": "sponsors"}
			go_hq(tabmap.get(scr, scr))
		"briefing":
			start_weekend()
		"from_back":
			start_weekend()
			race_from_back()
			_warm()
		"grid":
			start_weekend()
			skip_quali()
		"strategy":
			start_weekend()
			skip_quali()
			show_strategy()
		"quali":
			start_weekend()
			start_quali()
			_warm()
		"race", "pit":
			start_weekend()
			skip_quali()
			show_strategy()
			start_race()
			_warm()
			if scr == "pit":
				race.player.pit_state = 3
				race.player.position = race.track.point_at(race.track.box_s(0), race.track.pit_side * Track.BOX_D)
				race.player.stop_left = 999.0
				race.pit_minigame = true
				hud.start_minigame(3.6, 2)
		"results":
			start_weekend()
			skip_quali()
			show_strategy()
			start_race()
			race.bot = true
			for k in 60 * 60 * 12:
				race.step(Race.DT)
				if race.ended_sent:
					break
			if not race.ended_sent:
				race.finish_now()
		"cover":
			career.round = 3
			start_weekend()
			skip_quali()
			show_strategy()
			start_race()
			race.bot = true
			for k in int(warmup * 60.0):
				race.step(Race.DT)
			race.follow = race.order[2]
			race.cam_offset = Vector2(-36.0, 7.0)
			race.zoom_mul = 1.9
			hud.visible = false
			menus.visible = true
			if race.guide:
				race.guide.visible = false
			var shade := Menus.Shade.new()
			shade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
			menus.add_child(shade)
			var v := UI.vbox(0)
			v.position = Vector2(80, 0)
			v.set_anchors_and_offsets_preset(Control.PRESET_CENTER_LEFT)
			v.position = Vector2(90, -150)
			menus.add_child(v)
			v.add_child(UI.label("UZI GAMES", 44, UI.ACCENT, "bc-800"))
			v.add_child(UI.label("BACKMARKER", 210, UI.TEXT, "bc-800i"))
			v.add_child(UI.label("From the back of the grid to the title.", 56, UI.DIM, "bc-600"))
		"season":
			career.round = career.rounds()
			career.stage = "season_end"
			_route()


func _warm() -> void:
	race.autodrive = test_autodrive
	var n := int(warmup * 60.0)
	for k in n:
		race.step(Race.DT)
	race.cam_pos = race.follow.position


func _simulate(n: int) -> void:
	## Headless: play `n` rounds with the bot in your car, print the story.
	_demo_career()
	settings["length"] = "short" if OS.get_cmdline_user_args().has("--short") else "normal"
	test_bot = true
	var t0 := Time.get_ticks_msec()
	for k in n:
		if career.stage == "season_end":
			var sm := career.next_season()
			print("== season over: team %s, prize %s, %s" % [Data.ordinal(int(sm.pos)), Data.money(float(sm.prize)), "PROMOTED" if sm.up else "stays"])
			career.sign_mate(career.market[1])
			career.sponsors = [career.offers[0][1], career.offers[1][1]]
			career.stage = "hq"
		# spend money like a sensible player: cheapest part first
		var bought := true
		while bought:
			bought = false
			var best := ""
			for part in Data.PART_ORDER:
				if career.can_upgrade(part) and (best == "" or career.parts[part] < career.parts[best]):
					best = part
			if best != "" and career.money - career.upgrade_cost(best) > 150000:
				career.upgrade(best)
				bought = true
		if career.crew < 3 and career.money - career.train_cost() > 400000:
			career.train()
		start_weekend()
		skip_quali()
		show_strategy()
		start_race()
		var steps := 0
		while race != null and not race.ended_sent and steps < 60 * 60 * 25:
			race.step(Race.DT)
			race.events.clear()
			steps += 1
		if race and not race.ended_sent:
			race.finish_now()
		var res := race.results()
		race.ended_sent = true
		var grid_me := race.player.grid + 1
		_end_race()
		var rep := career.apply_race(res)
		print("S%d R%d %-18s %s  grid P%2d -> P%2d, mate P%2d, net %8s, money %8s, parts %s crew %d" % [
			career.season, career.round, TrackData.TRACKS[weekend.track].name, career.lg().name, grid_me,
			int(rep.pos), int(rep.mate_pos), Data.money(float(rep.net)), Data.money(float(career.money)),
			str(career.parts.values()), career.crew])
		weekend = {}
	print("done in %d ms" % (Time.get_ticks_msec() - t0))
	get_tree().quit()
