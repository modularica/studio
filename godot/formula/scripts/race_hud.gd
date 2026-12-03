class_name RaceHud
extends Control
## The race screen: timing tower, lap timer, mini-map, tyres, speed,
## engineer messages, start lights, the pit stop game, touch controls.

signal pause_pressed
signal minigame_finished(extra: float)
signal gun

var race: Race
var touch := false
var settings := {}

var tower: VBoxContainer
var head_pos: Label
var head_lap: Label
var timer_lbl: Label
var best_lbl: Label
var last_lbl: Label
var minimap: MiniMap
var tyre_w: TyreBox
var speed_lbl: Label
var tow_lbl: Label
var unit_lbl: Label
var msg_box: PanelContainer
var msg_lbl: Label
var msg_t := 0.0
var lights: Lights
var pit_game: PitGame
var pit_info: Label
var tyre_buttons: HBoxContainer
var pause_btn: Button
var box_btn: Button
var top_right: Control
var _tick := 0.0
var _last_pos := 0
var _warned := {}
var tips := false        # the guide's radio tips (first season)
var _tip_t := 0.0
var _best_pos := 99

# touch
var touches := {}       # finger index -> zone
var t_steer := 0.0
var t_gas := 0.0
var t_brake := 0.0


func setup(r: Race, s: Dictionary) -> void:
	race = r
	settings = s
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	touch = DisplayServer.is_touchscreen_available() or bool(s.get("force_touch", false))
	_build()


func _build() -> void:
	# timing tower (top left)
	var tw := UI.panel(Color(0.06, 0.07, 0.09, 0.82), 10, 12)
	tw.position = Vector2(18, 18)
	add_child(tw)
	var tv := UI.vbox(4)
	tw.add_child(tv)
	var hh := UI.hbox(14)
	tv.add_child(hh)
	head_pos = UI.label("P1/16", 40, UI.GOLD, "bc-800i")
	hh.add_child(head_pos)
	head_lap = UI.label("LAP 1/5", 26, UI.TEXT, "bc-700")
	head_lap.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	hh.add_child(head_lap)
	tower = UI.vbox(2)
	tower.custom_minimum_size = Vector2(250, 0)
	tv.add_child(tower)
	# lap timer (top right)
	top_right = UI.vbox(8)
	top_right.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
	top_right.position = Vector2(-238, 18)
	top_right.custom_minimum_size = Vector2(220, 0)
	add_child(top_right)
	var tp := UI.panel(Color(0.06, 0.07, 0.09, 0.82), 10, 12)
	top_right.add_child(tp)
	var tpv := UI.vbox(0)
	tp.add_child(tpv)
	timer_lbl = UI.label("0:00.000", 34, UI.TEXT, "bc-800")
	timer_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	tpv.add_child(timer_lbl)
	best_lbl = UI.label("best -", 18, UI.DIM, "bc-600")
	best_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	tpv.add_child(best_lbl)
	last_lbl = UI.label("last -", 18, UI.DIM, "bc-600")
	last_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	tpv.add_child(last_lbl)
	minimap = MiniMap.new()
	minimap.race = race
	minimap.custom_minimum_size = Vector2(220, 170)
	top_right.add_child(minimap)
	# tyres (bottom left)
	tyre_w = TyreBox.new()
	tyre_w.race = race
	if touch:
		tyre_w.position = Vector2(18, 318)
	else:
		tyre_w.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_LEFT)
		tyre_w.position = Vector2(18, -128)
	tyre_w.size = Vector2(290, 110)
	add_child(tyre_w)
	pit_info = UI.label("", 22, UI.GOLD, "bc-800")
	pit_info.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM)
	pit_info.position = Vector2(-250, -150)
	pit_info.custom_minimum_size = Vector2(500, 0)
	pit_info.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	add_child(pit_info)
	tyre_buttons = UI.hbox(8)
	if touch:
		tyre_buttons.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
		tyre_buttons.position = Vector2(-372, 370)
	else:
		tyre_buttons.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_LEFT)
		tyre_buttons.position = Vector2(18, -222)
	add_child(tyre_buttons)
	for t: String in ["S", "M", "H"]:
		var b := UI.button("%s  %s" % [t, Data.TYRES[t].name.to_upper()], "dark", 20)
		b.custom_minimum_size = Vector2(110, 44)
		b.pressed.connect(func(): _pick_tyre(t))
		b.set_meta("t", t)
		tyre_buttons.add_child(b)
	tyre_buttons.visible = false
	# speed (bottom centre)
	var sp := UI.vbox(-8)
	sp.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM)
	sp.position = Vector2(-80, -112)
	sp.custom_minimum_size = Vector2(160, 0)
	add_child(sp)
	speed_lbl = UI.label("0", 60, UI.TEXT, "bc-800i")
	speed_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	sp.add_child(speed_lbl)
	unit_lbl = UI.label("KM/H", 18, UI.DIM, "bc-700")
	unit_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	sp.add_child(unit_lbl)
	tow_lbl = UI.label("SLIPSTREAM", 22, UI.BLUE, "bc-800i")
	tow_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	tow_lbl.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM)
	tow_lbl.position = Vector2(-100, -148)
	tow_lbl.custom_minimum_size = Vector2(200, 0)
	tow_lbl.modulate = Color(1, 1, 1, 0)
	add_child(tow_lbl)
	# engineer messages (top centre)
	msg_box = UI.panel(Color(0.06, 0.07, 0.09, 0.88), 10, 14)
	msg_box.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP)
	msg_box.position = Vector2(-260, 96)
	msg_box.custom_minimum_size = Vector2(520, 0)
	add_child(msg_box)
	msg_lbl = UI.label("", 24, UI.TEXT, "bc-700")
	msg_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	msg_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	msg_box.add_child(msg_lbl)
	msg_box.visible = false
	lights = Lights.new()
	lights.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP)
	lights.position = Vector2(-200, 28)
	lights.size = Vector2(400, 90)
	add_child(lights)
	# pause
	pause_btn = UI.button("II", "ghost", 22)
	pause_btn.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP)
	pause_btn.position = Vector2(-26, 14)
	pause_btn.custom_minimum_size = Vector2(52, 44)
	pause_btn.pressed.connect(func(): pause_pressed.emit())
	add_child(pause_btn)
	# box button (useful with touch, also clickable)
	box_btn = UI.button("BOX", "blue", 24)
	if touch:
		box_btn.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
		box_btn.position = Vector2(-128, 300)
	else:
		box_btn.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_RIGHT)
		box_btn.position = Vector2(-128, -84)
	box_btn.custom_minimum_size = Vector2(108, 56)
	box_btn.pressed.connect(toggle_box)
	add_child(box_btn)
	pit_game = PitGame.new()
	pit_game.race = race
	pit_game.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	pit_game.visible = false
	pit_game.done.connect(func(extra): minigame_finished.emit(extra))
	pit_game.fired.connect(func(): gun.emit())
	add_child(pit_game)
	if race.mode == Race.QUALI:
		tyre_w.visible = false
		box_btn.visible = false
		lights.visible = false
	if not race.stops:
		tyre_w.visible = false
		box_btn.visible = false


func say(text: String, t := 3.2) -> void:
	msg_lbl.text = text
	msg_box.visible = true
	msg_t = t


func toggle_box() -> void:
	var c := race.player
	if c == null or race.mode != Race.RACE or c.finished or c.pit_state >= 2 or not race.stops:
		return
	c.pit_request = not c.pit_request
	if c.pit_request:
		say("Box, box! Pit this lap.  Tyres: %s" % Data.TYRES[c.pit_next].name)
	else:
		say("Okay, stay out.")
		if c.pit_state == 1:
			c.pit_state = 0


func _pick_tyre(t: String) -> void:
	if race.player:
		race.player.pit_next = t


func start_minigame(base: float, level: int) -> void:
	pit_game.start(base, level, race.player)


func _process(delta: float) -> void:
	if race == null or race.player == null and race.mode != Race.ATTRACT:
		return
	msg_t -= delta
	if msg_t <= 0.0:
		msg_box.visible = false
	lights.n = race.lights_n
	lights.go = race.phase == Race.GO
	lights.t += delta
	lights.visible = race.mode == Race.RACE and (race.phase == Race.GRID or race.time < 1.2)
	lights.queue_redraw()
	var c := race.player
	if c == null:
		return
	speed_lbl.text = "%d" % int(c.speed * 3.6)
	unit_lbl.text = "KM/H  ·  %s" % ("N" if c.frozen else str(c.gear))
	var tow := clampf((c.draft - 0.2) / 0.5, 0.0, 1.0) if c.pit_state < 2 else 0.0
	tow_lbl.modulate.a = lerpf(tow_lbl.modulate.a, tow, 1.0 - exp(-delta * 8.0))
	var lap_t := (race.time - c.lap_start) if race.mode == Race.RACE else (race.clock - c.lap_start if c.has_meta("timing") else 0.0)
	if race.phase != Race.GO:
		lap_t = 0.0
	timer_lbl.text = Data.lap_time(maxf(lap_t, 0.0))
	best_lbl.text = "BEST  " + (Data.lap_time(c.best_lap) if c.best_lap > 0.0 else "-")
	last_lbl.text = "LAST  " + (Data.lap_time(c.last_lap) if c.last_lap > 0.0 else "-")
	_tick -= delta
	if _tick <= 0.0:
		_tick = 0.2
		_tower()
		_advice()
	minimap.queue_redraw()
	tyre_w.queue_redraw()
	var show_pick := race.mode == Race.RACE and (c.pit_request or c.pit_state >= 1) and c.pit_state < 3
	tyre_buttons.visible = show_pick
	for b: Button in tyre_buttons.get_children():
		var sel: bool = b.get_meta("t") == c.pit_next
		b.modulate = Color(1, 1, 1, 1) if sel else Color(1, 1, 1, 0.55)
		b.text = ("> " if sel else "") + "%s  %s" % [b.get_meta("t"), Data.TYRES[b.get_meta("t")].name.to_upper()]
	if race.mode == Race.RACE:
		if c.pit_state >= 2:
			pit_info.text = "PIT LANE  ·  LIMITER ON"
		elif c.pit_request:
			pit_info.text = "BOX THIS LAP  ·  pick tyres: 1 2 3"
		else:
			pit_info.text = ""
		box_btn.text = "STAY OUT" if c.pit_request else "BOX"
		box_btn.visible = not c.finished and c.pit_state < 2 and race.stops
	if tips:
		_radio_tips(delta)


func _tower() -> void:
	for ch in tower.get_children():
		ch.queue_free()
	var c := race.player
	var pos := race.position_of(c)
	var total := race.cars.size()
	if race.mode == Race.QUALI:
		head_pos.text = "QUALIFYING"
		head_lap.text = "LAP %d/%d" % [mini(race.quali_times.size() + 1, race.quali_laps), race.quali_laps]
		return
	head_pos.text = "P%d/%d" % [pos, total]
	head_lap.text = "LAP %d/%d" % [mini(c.laps + 1, race.laps), race.laps]
	var idx := pos - 1
	var show: Array = []
	if idx > 2:
		show.append(0)
	for k in range(maxi(idx - 2, 0), mini(idx + 3, total)):
		show.append(k)
	for k in total:
		var o: Car = race.order[k]
		if o.is_mate and not show.has(k):
			show.append(k)
	show.sort()
	var prev := -1
	for k: int in show:
		if prev >= 0 and k > prev + 1:
			var dots := UI.label("···", 14, UI.DIM)
			tower.add_child(dots)
		prev = k
		var o: Car = race.order[k]
		var row := UI.hbox(8)
		var pl := UI.label("%d" % (k + 1), 20, UI.TEXT if not o.is_player else UI.GOLD, "bc-800")
		pl.custom_minimum_size = Vector2(26, 0)
		pl.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
		row.add_child(pl)
		row.add_child(UI.swatch(o.col, 5, 22))
		var nm := UI.label(o.code, 20, UI.GOLD if o.is_player else UI.TEXT, "bc-700")
		nm.custom_minimum_size = Vector2(60, 0)
		row.add_child(nm)
		var gap_txt := ""
		if o == c:
			gap_txt = "YOU" if not o.finished else "FINISHED"
		elif k < idx:
			gap_txt = "-%.1f" % race.gap(c, o)
		else:
			gap_txt = "+%.1f" % race.gap(o, c)
		if o.pit_state >= 2:
			gap_txt = "PIT"
		var gl := UI.label(gap_txt, 18, UI.DIM, "bc-600")
		gl.custom_minimum_size = Vector2(70, 0)
		gl.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
		row.add_child(gl)
		var tl := UI.label(o.tyre, 16, Color(Data.TYRES[o.tyre].col), "bc-800")
		row.add_child(tl)
		tower.add_child(row)
	if pos < _last_pos and _last_pos > 0 and race.time > 3.0:
		pass
	_last_pos = pos


func _advice() -> void:
	var c := race.player
	if race.mode != Race.RACE or c.finished or race.phase != Race.GO:
		return
	var left := race.laps - c.laps
	if c.stops == 0 and c.used.size() < 2 and left <= 2 and not c.pit_request and not _warned.has("rule"):
		_warned["rule"] = true
		say("You must use two tyre types. Box this lap! (B)", 5.0)
	elif c.wear > 0.62 and not c.pit_request and c.pit_state == 0 and not _warned.has("wear%d" % c.stops) and left > 1:
		_warned["wear%d" % c.stops] = true
		say("Tyres are going off. Box when you are ready (B).", 4.5)
	elif left == 1 and not _warned.has("last"):
		_warned["last"] = true
		say("Last lap! Bring it home.", 3.0)


## The engineer's tips in the first races: one at a time, each once.
func _radio_tips(delta: float) -> void:
	var c := race.player
	_tip_t -= delta
	if c == null or c.finished or race.paused or race.phase != Race.GO or _tip_t > 0.0 or msg_t > 0.4:
		return
	var tip := ""
	var key := ""
	if race.mode == Race.RACE:
		var pos := race.position_of(c)
		if _best_pos == 99:
			_best_pos = pos
		# braking zone ahead on the line
		if not _warned.has("t_brake") and c.speed > 30.0 and race.time > 4.0:
			var v := c.ai.profile
			var i := race.track.idx_at(c.s + c.speed * 1.4)
			if v[i] < c.vf - 12.0:
				key = "t_brake"
				tip = "Red on the road ahead: brake now, before the corner!"
		if key == "" and not _warned.has("t_off") and (c.surf == Track.GRASS or c.surf == Track.GRAVEL) and c.speed > 6.0:
			key = "t_off"
			tip = "Grass is slow! Steer back onto the track."
		if key == "" and not _warned.has("t_tow") and c.draft > 0.55:
			key = "t_tow"
			tip = "Slipstream! The car ahead pulls you along. Pull out to the side and pass."
		if key == "" and pos < _best_pos:
			_best_pos = pos
			if not _warned.has("t_pass"):
				key = "t_pass"
				tip = "Nice pass! Now P%d. Keep going." % pos
		if key == "" and not _warned.has("t_kerb") and c.surf == Track.KERB and c.speed > 25.0:
			key = "t_kerb"
			tip = "The red and white kerbs are fine to use. Grass is not."
		if key == "" and not _warned.has("t_hill") and c.crest < -0.0005 and c.speed > 45.0:
			key = "t_hill"
			tip = "Over the top of a hill the car goes light: easy on the steering."
	if key != "":
		_warned[key] = true
		say(tip, 4.0)
		_tip_t = 6.0


# --- touch ----------------------------------------------------------------------

func _zone(p: Vector2) -> String:
	var vs := get_viewport_rect().size
	if p.y < vs.y * 0.55:
		return ""
	if p.x < vs.x * 0.16:
		return "left"
	if p.x < vs.x * 0.32:
		return "right"
	if p.x > vs.x * 0.84:
		return "gas"
	if p.x > vs.x * 0.68:
		return "brake"
	return ""


func _input(event: InputEvent) -> void:
	if not touch or race == null:
		return
	if pit_game.visible:
		return
	if event is InputEventScreenTouch:
		if event.pressed:
			var z := _zone(event.position)
			if z != "":
				touches[event.index] = z
		else:
			touches.erase(event.index)
		_apply_touch()
	elif event is InputEventScreenDrag:
		if touches.has(event.index):
			var z := _zone(event.position)
			if z != "":
				touches[event.index] = z
			_apply_touch()


func _apply_touch() -> void:
	var l := false
	var r := false
	var g := false
	var b := false
	for z in touches.values():
		match z:
			"left":
				l = true
			"right":
				r = true
			"gas":
				g = true
			"brake":
				b = true
	t_steer = (1.0 if r else 0.0) - (1.0 if l else 0.0)
	t_gas = 1.0 if g else 0.0
	t_brake = 1.0 if b else 0.0
	race.ext = {"steer": t_steer, "gas": t_gas, "brake": t_brake}
	queue_redraw()


func release_touches() -> void:
	touches.clear()
	_apply_touch()


func _draw() -> void:
	if not touch or race == null or race.mode == Race.ATTRACT:
		return
	var vs := get_viewport_rect().size
	var r := minf(vs.y * 0.11, 70.0)
	var y := vs.y - r - 26.0
	var zones := {"left": Vector2(vs.x * 0.08, y), "right": Vector2(vs.x * 0.24, y), "brake": Vector2(vs.x * 0.76, y), "gas": Vector2(vs.x * 0.92, y)}
	var held: Array = touches.values()
	for z: String in zones:
		var c: Vector2 = zones[z]
		var on := held.has(z)
		draw_circle(c, r, Color(1, 1, 1, 0.22 if on else 0.1))
		draw_arc(c, r, 0, TAU, 40, Color(1, 1, 1, 0.35), 3.0, true)
		var f := UI.font("bc-800")
		var txt: String = {"left": "<", "right": ">", "brake": "BRAKE", "gas": "GAS"}[z]
		var fs := 30 if txt.length() <= 1 else 20
		var w := f.get_string_size(txt, HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x
		draw_string(f, c + Vector2(-w * 0.5, fs * 0.35), txt, HORIZONTAL_ALIGNMENT_LEFT, -1, fs, Color(1, 1, 1, 0.8))


# --- widgets --------------------------------------------------------------------

class MiniMap extends Control:
	var race: Race
	var _poly := PackedVector2Array()
	var _cols := PackedColorArray()
	var _k := 1.0
	var _off := Vector2.ZERO

	func _ready() -> void:
		mouse_filter = Control.MOUSE_FILTER_IGNORE

	func _fit() -> void:
		var t := race.track
		var r := Rect2(race.map_point(t.pts[0]), Vector2.ZERO)
		for i in range(0, t.n, 4):
			r = r.expand(race.map_point(t.pts[i]))
		var mn := r.position
		var sz := r.size
		_k = minf((size.x - 20.0) / sz.x, (size.y - 20.0) / sz.y)
		_off = (size - sz * _k) * 0.5 - mn * _k
		_poly = PackedVector2Array()
		_cols = PackedColorArray()
		# the line is coloured by height: blue low, warm yellow high
		var h0 := INF
		var h1 := -INF
		for i in t.n:
			h0 = minf(h0, t.h[i])
			h1 = maxf(h1, t.h[i])
		for i in range(0, t.n, 4):
			_poly.append(race.map_point(t.pts[i]) * _k + _off)
			var f := (t.h[i] - h0) / maxf(h1 - h0, 1.0)
			_cols.append(Color(0.55, 0.78, 1.0).lerp(Color(1.0, 0.84, 0.42), f))
		_poly.append(_poly[0])
		_cols.append(_cols[0])

	func _draw() -> void:
		if race == null or race.track == null:
			return
		if _poly.is_empty() or size.x < 10.0:
			_fit()
		draw_rect(Rect2(Vector2.ZERO, size), Color(0.06, 0.07, 0.09, 0.6))
		draw_polyline(_poly, Color(1, 1, 1, 0.18), 7.0, true)
		draw_polyline_colors(_poly, _cols, 2.8, true)
		draw_circle(race.map_point(race.track.pts[0]) * _k + _off, 4.0, UI.ACCENT)
		for c: Car in race.cars:
			if c.is_player:
				continue
			draw_circle(race.map_point(c.position) * _k + _off, 3.6, c.col)
		if race.player:
			var p := race.map_point(race.player.position) * _k + _off
			draw_circle(p, 6.0, Color.WHITE)
			draw_circle(p, 4.0, race.player.col)


class TyreBox extends Control:
	var race: Race

	func _draw() -> void:
		if race == null or race.player == null:
			return
		var c := race.player
		draw_style_box(UI.box(Color(0.06, 0.07, 0.09, 0.82), 10, 12), Rect2(Vector2.ZERO, size))
		var tcol := Color(Data.TYRES[c.tyre].col)
		var cc := Vector2(52, size.y * 0.5)
		draw_circle(cc, 34, Color("1b1d21"))
		draw_arc(cc, 30, 0, TAU, 48, tcol, 6.0, true)
		var f := UI.font("bc-800")
		var w := f.get_string_size(c.tyre, HORIZONTAL_ALIGNMENT_LEFT, -1, 34).x
		draw_string(f, cc + Vector2(-w * 0.5, 12), c.tyre, HORIZONTAL_ALIGNMENT_LEFT, -1, 34, Color.WHITE)
		var life := 1.0 - c.wear
		var lc := UI.GOOD if life > 0.5 else (UI.GOLD if life > 0.28 else UI.BAD)
		var f2 := UI.font("bc-700")
		draw_string(f2, Vector2(100, 40), Data.TYRES[c.tyre].name.to_upper(), HORIZONTAL_ALIGNMENT_LEFT, -1, 20, UI.DIM)
		draw_string(UI.font("bc-800"), Vector2(100, 80), "%d%%" % int(round(life * 100.0)), HORIZONTAL_ALIGNMENT_LEFT, -1, 38, lc)
		# four little tyres
		for k in 4:
			var x := 214.0 + (k % 2) * 30.0
			var y := 30.0 + (k / 2) * 38.0
			var wk := clampf(c.wear * (1.08 if k < 2 else 0.95), 0.0, 1.0)
			var col := UI.GOOD.lerp(UI.GOLD, clampf(wk * 2.0, 0.0, 1.0)) if wk < 0.5 else UI.GOLD.lerp(UI.BAD, clampf((wk - 0.5) * 2.0, 0.0, 1.0))
			draw_rect(Rect2(Vector2(x, y), Vector2(20, 30)), col)
			draw_rect(Rect2(Vector2(x, y), Vector2(20, 30)), Color(0, 0, 0, 0.5), false, 2.0)
		if c.lock > 0.0 or c.spin > 0.2:
			draw_string(f2, Vector2(196, 54), "!", HORIZONTAL_ALIGNMENT_LEFT, -1, 30, UI.BAD)


class Lights extends Control:
	var n := 0
	var go := false
	var t := 0.0

	func _ready() -> void:
		mouse_filter = Control.MOUSE_FILTER_IGNORE

	func _draw() -> void:
		var w := size.x
		draw_style_box(UI.box(Color(0.05, 0.05, 0.06, 0.9), 14, 10), Rect2(Vector2.ZERO, size))
		for k in 5:
			var c := Vector2(w * (0.14 + 0.18 * k), size.y * 0.5)
			var col := Color("2b2f36")
			if go:
				col = Color("2fd25a") if fmod(t, 0.3) < 0.2 else Color("1d8c3a")
			elif n > k:
				col = Color("ff2a1f")
			draw_circle(c, 26, Color("0c0d0f"))
			draw_circle(c, 21, col)
			if n > k and not go:
				draw_circle(c, 30, Color(1, 0.15, 0.1, 0.18))


class PitGame extends Control:
	## Four wheel guns: press when the ring closes on each wheel.
	signal done(extra: float)
	signal fired
	const WHEELS := [Vector2(1.55, -0.8), Vector2(1.55, 0.8), Vector2(-1.75, -0.82), Vector2(-1.75, 0.82)]
	var race: Race
	var k := 0
	var t := 0.0
	var period := 0.7
	var ring := 0.6
	var perfect := 0.06
	var good := 0.15
	var marks: Array = []
	var extra := 0.0
	var finish_t := -1.0
	var car: Car
	var active := false

	func start(base: float, level: int, c: Car) -> void:
		car = c
		period = base * 0.9 / 4.0
		ring = maxf(period - 0.12, 0.38)
		perfect = Data.CREW.perfect[clampi(level - 1, 0, 4)]
		good = Data.CREW.good[clampi(level - 1, 0, 4)]
		k = 0
		t = -0.35
		marks = []
		extra = 0.0
		finish_t = -1.0
		active = true
		visible = true
		mouse_filter = Control.MOUSE_FILTER_STOP

	func _process(delta: float) -> void:
		if not visible:
			return
		if active:
			t += delta
			if t > ring + good:
				_mark(0.9, "SLOW", UI.BAD)
		else:
			finish_t += delta
			if finish_t > 0.9:
				visible = false
				mouse_filter = Control.MOUSE_FILTER_IGNORE
				done.emit(extra)
		queue_redraw()

	func press() -> void:
		if not active or t < 0.0:
			return
		var off := absf(t - ring)
		if off <= perfect:
			_mark(0.0, "PERFECT", UI.GOOD)
		elif off <= good:
			_mark(0.25, "GOOD", UI.GOLD)
		else:
			_mark(0.9, "SLOW", UI.BAD)

	func _mark(pen: float, text: String, col: Color) -> void:
		fired.emit()
		marks.append([text, col])
		extra += pen
		k += 1
		t = -0.08
		if k >= 4:
			active = false
			finish_t = 0.0

	func _gui_input(event: InputEvent) -> void:
		if (event is InputEventMouseButton and event.pressed) or (event is InputEventScreenTouch and event.pressed):
			press()
			accept_event()

	func _unhandled_input(event: InputEvent) -> void:
		if visible and (event.is_action_pressed("pit_gun") or event.is_action_pressed("ui_accept")):
			press()
			get_viewport().set_input_as_handled()

	func _draw() -> void:
		var vs := size
		var f := UI.font("bc-800i")
		var f2 := UI.font("bc-700")
		# a panel at the bottom; the rings sit on the real wheels
		var pw := Vector2(minf(560.0, vs.x - 40.0), 96.0)
		var p0 := Vector2((vs.x - pw.x) * 0.5, vs.y - pw.y - 150.0)
		draw_style_box(UI.box(Color(0.07, 0.08, 0.1, 0.88), 14, 14), Rect2(p0, pw))
		draw_string(f, p0 + Vector2(22, 44), "PIT STOP", HORIZONTAL_ALIGNMENT_LEFT, -1, 36, UI.TEXT)
		var hint := "SPACE / tap when the ring closes"
		if not active:
			hint = "+%.2f s" % extra if extra > 0.0 else "Perfect stop!"
		draw_string(f2, p0 + Vector2(22, 78), hint, HORIZONTAL_ALIGNMENT_LEFT, -1, 22, UI.DIM if active else (UI.GOOD if extra == 0.0 else UI.GOLD))
		# four little lights: done wheels
		for i in 4:
			var cc := p0 + Vector2(pw.x - 150.0 + i * 34.0, pw.y * 0.5)
			var col := Color(1, 1, 1, 0.15)
			if i < marks.size():
				col = marks[i][1]
			elif i == k and active:
				col = Color(1, 1, 1, 0.6)
			draw_circle(cc, 11, col)
		if race == null or car == null or race.cam == null:
			return
		var centre := race.cam.unproject_position(race.car_point(car, 0.4))
		for i in 4:
			var wp := race.wheel_screen(car, i)
			var out := (wp - centre).normalized()
			if i < marks.size():
				var m: Array = marks[i]
				draw_circle(wp, 16, Color(m[1], 0.8))
				var tw := f2.get_string_size(m[0], HORIZONTAL_ALIGNMENT_LEFT, -1, 22).x
				var lp := wp + out * 46.0
				draw_string_outline(f2, lp + Vector2(-tw * 0.5, 8), m[0], HORIZONTAL_ALIGNMENT_LEFT, -1, 22, 6, Color(0, 0, 0, 0.6))
				draw_string(f2, lp + Vector2(-tw * 0.5, 8), m[0], HORIZONTAL_ALIGNMENT_LEFT, -1, 22, m[1])
			elif i == k and active:
				var target := 20.0
				var frac := clampf(t / ring, 0.0, 1.0)
				var r := lerpf(target * 3.6, target, frac)
				if t > ring:
					r = target * (1.0 - (t - ring) / good * 0.3)
				draw_arc(wp, target, 0, TAU, 40, Color(1, 1, 1, 0.85), 3.0, true)
				draw_arc(wp, r, 0, TAU, 48, UI.GOLD, 5.0, true)
