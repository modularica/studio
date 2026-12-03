class_name Menus
extends Control
## Every screen that is not the race itself: title, new team, picking a
## teammate and sponsors, the team HQ, the race weekend (briefing,
## qualifying result, strategy, results), the end of a season, settings and
## the pause menu. Screens are rebuilt from scratch each time they open.

var main: Node
var career: Career
var root: Control
var overlay: Control
var tab := "overview"
var _sel := {}


func setup(m: Node) -> void:
	main = m
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	var th := Theme.new()
	th.default_font = UI.font("b-500")
	th.default_font_size = 20
	theme = th


func clear() -> void:
	for c in get_children():
		c.queue_free()
	root = null
	overlay = null
	visible = true


func hide_all() -> void:
	clear()
	visible = false


# --- building blocks ----------------------------------------------------------

func _bg(alpha := 1.0) -> Control:
	var bg := Backdrop.new()
	bg.alpha = alpha
	bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(bg)
	return bg


func _frame(title: String, sub := "") -> VBoxContainer:
	var m := MarginContainer.new()
	m.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	for side in ["left", "right"]:
		m.add_theme_constant_override("margin_" + side, 40)
	m.add_theme_constant_override("margin_top", 28)
	m.add_theme_constant_override("margin_bottom", 24)
	add_child(m)
	var v := UI.vbox(14)
	m.add_child(v)
	if title != "":
		var h := UI.vbox(0)
		v.add_child(h)
		h.add_child(UI.label(title, 46, UI.TEXT, "bc-800i"))
		if sub != "":
			h.add_child(UI.label(sub, 22, UI.DIM, "bc-600"))
	root = v
	return v


func _footer(v: VBoxContainer) -> HBoxContainer:
	var gap := UI.fill()
	gap.size_flags_stretch_ratio = 0.001
	v.add_child(gap)
	var f := UI.hbox(12)
	v.add_child(f)
	return f


func _card(bg := UI.PANEL, pad := 16) -> Array:
	var p := UI.panel(bg, 12, pad)
	var v := UI.vbox(8)
	p.add_child(v)
	return [p, v]


func _stat(v: VBoxContainer, name: String, value: float, maxv: float, col: Color, text: String) -> void:
	var h := UI.hbox(10)
	v.add_child(h)
	var nl := UI.label(name, 18, UI.DIM, "bc-700")
	nl.custom_minimum_size = Vector2(110, 0)
	h.add_child(nl)
	var m := UI.Meter.new(value, maxv, col)
	m.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	h.add_child(m)
	var tl := UI.label(text, 18, UI.TEXT, "bc-700")
	tl.custom_minimum_size = Vector2(46, 0)
	tl.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	h.add_child(tl)


func _scroll(v: Control) -> VBoxContainer:
	var sc := ScrollContainer.new()
	sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sc.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	v.add_child(sc)
	var inner := UI.vbox(10)
	inner.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sc.add_child(inner)
	return inner


# --- title --------------------------------------------------------------------

func show_title(has_save: bool, summary: String) -> void:
	clear()
	var shade := Shade.new()
	shade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(shade)
	var m := MarginContainer.new()
	m.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	m.add_theme_constant_override("margin_left", 64)
	m.add_theme_constant_override("margin_top", 60)
	m.add_theme_constant_override("margin_bottom", 40)
	add_child(m)
	var v := UI.vbox(10)
	m.add_child(v)
	var by := UI.label("UZI GAMES PRESENTS", 20, UI.ACCENT, "bc-800")
	v.add_child(by)
	v.add_child(UI.label("BACKMARKER", 104, UI.TEXT, "bc-800i"))
	v.add_child(UI.label("From the back of the grid to the title.", 28, UI.DIM, "bc-600"))
	v.add_child(UI.spacer(0, 26))
	var bx := UI.vbox(12)
	bx.custom_minimum_size = Vector2(380, 0)
	bx.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	v.add_child(bx)
	if has_save:
		var cb := UI.button("CONTINUE CAREER", "primary", 30)
		cb.pressed.connect(func(): main.continue_career())
		bx.add_child(cb)
		if summary != "":
			bx.add_child(UI.label(summary, 18, UI.DIM, "bc-600"))
	var nb := UI.button("NEW CAREER", "ghost" if has_save else "primary", 30)
	nb.pressed.connect(func(): _confirm_new(has_save))
	bx.add_child(nb)
	var gb := UI.button("GUIDE: F1 IN 2 MINUTES", "ghost", 24)
	gb.pressed.connect(func(): show_guide(null, func(): main.go_title()))
	bx.add_child(gb)
	var sb := UI.button("SETTINGS", "ghost", 24)
	sb.pressed.connect(func(): show_settings(func(): main.go_title()))
	bx.add_child(sb)
	var fb := UI.button("HOW WAS IT?", "ghost", 20)
	fb.pressed.connect(func(): main.feedback("menu"))
	bx.add_child(fb)
	v.add_child(UI.fill())
	var keys := "Drive: arrows / WASD  ·  B: box  ·  1 2 3: tyres  ·  Esc: pause  ·  Gamepad works too"
	v.add_child(UI.label(keys, 18, Color(1, 1, 1, 0.55), "bc-600"))


func _confirm_new(has_save: bool) -> void:
	if not has_save:
		main.new_career()
		return
	_dialog("Start a new career?", "Your current team and its progress will be replaced.", "START OVER", func(): main.new_career())


func _dialog(title: String, text: String, ok_text: String, ok: Callable) -> void:
	var dim := ColorRect.new()
	dim.color = Color(0, 0, 0, 0.6)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(dim)
	var c := CenterContainer.new()
	c.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(c)
	var cv := _card(UI.PANEL2, 24)
	cv[0].custom_minimum_size = Vector2(520, 0)
	c.add_child(cv[0])
	cv[1].add_child(UI.label(title, 34, UI.TEXT, "bc-800i"))
	cv[1].add_child(UI.body(text))
	var h := UI.hbox(10)
	cv[1].add_child(h)
	var no := UI.button("CANCEL", "ghost", 22)
	no.pressed.connect(func():
		dim.queue_free()
		c.queue_free())
	h.add_child(no)
	var yes := UI.button(ok_text, "primary", 22)
	yes.pressed.connect(func():
		dim.queue_free()
		c.queue_free()
		ok.call())
	h.add_child(yes)


# --- how do you want to start --------------------------------------------------

func show_start_choice() -> void:
	clear()
	_bg()
	var v := _frame("NEW CAREER", "How much do you know about Formula 1?")
	v.add_child(UI.spacer(0, 30))
	var h := UI.hbox(20)
	v.add_child(h)
	var opts := [
		[true, "TEACH ME, STEP BY STEP", "Recommended", "New to Formula 1? Your race engineer opens the game one part at a time in your first season: driving first, then upgrades, qualifying, tyres and pit stops, the crew and your teammate.", "primary"],
		[false, "I KNOW FORMULA 1", "Everything open", "Pick your teammate and sponsors, then qualifying, tyre strategy and pit stops from the very first race. The guide is still there when you need it.", "dark"]]
	for o: Array in opts:
		var cv := _card(UI.PANEL, 22)
		cv[0].size_flags_horizontal = Control.SIZE_EXPAND_FILL
		h.add_child(cv[0])
		cv[1].add_child(UI.label(str(o[2]).to_upper(), 18, UI.ACCENT if o[0] else UI.DIM, "bc-800"))
		cv[1].add_child(UI.label(str(o[1]), 36, UI.TEXT, "bc-800i"))
		var body := UI.body(str(o[3]), 21)
		body.custom_minimum_size = Vector2(0, 110)
		cv[1].add_child(body)
		var b := UI.button("CHOOSE", str(o[4]), 26)
		var guided: bool = o[0]
		b.pressed.connect(func(): main.start_choice(guided))
		cv[1].add_child(b)
	v.add_child(UI.spacer(0, 10))
	v.add_child(UI.body("The guide is always one click away: on the title screen, in the team HQ and in the pause menu.", 19))
	var f := _footer(v)
	var back := UI.button("BACK", "ghost", 24)
	back.pressed.connect(func(): main.go_title())
	f.add_child(back)


# --- new team -----------------------------------------------------------------

func show_new_team() -> void:
	clear()
	_bg()
	var v := _frame("YOUR TEAM", "Every champion started somewhere. You start at the back.")
	if not _sel.has("name"):
		_sel["name"] = Data.TEAM_NAMES[0]
		_sel["col"] = Data.TEAM_COLORS[0]
		_sel["ni"] = 0
	var h := UI.hbox(30)
	h.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.add_child(h)
	var left := UI.vbox(16)
	left.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	h.add_child(left)
	left.add_child(UI.label("TEAM NAME", 20, UI.DIM, "bc-700"))
	var nh := UI.hbox(10)
	left.add_child(nh)
	var prev := UI.button("<", "dark", 30)
	prev.custom_minimum_size = Vector2(58, 58)
	nh.add_child(prev)
	var name_l := UI.label(_sel.name, 44, UI.TEXT, "bc-800i")
	name_l.custom_minimum_size = Vector2(420, 0)
	name_l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	nh.add_child(name_l)
	var nxt := UI.button(">", "dark", 30)
	nxt.custom_minimum_size = Vector2(58, 58)
	nh.add_child(nxt)
	var step := func(d: int):
		_sel.ni = posmod(int(_sel.ni) + d, Data.TEAM_NAMES.size())
		_sel.name = Data.TEAM_NAMES[_sel.ni]
		name_l.text = _sel.name
	prev.pressed.connect(func(): step.call(-1))
	nxt.pressed.connect(func(): step.call(1))
	left.add_child(UI.spacer(0, 10))
	left.add_child(UI.label("COLOURS", 20, UI.DIM, "bc-700"))
	var grid := GridContainer.new()
	grid.columns = 5
	grid.add_theme_constant_override("h_separation", 12)
	grid.add_theme_constant_override("v_separation", 12)
	left.add_child(grid)
	var preview := CarPreview.new()
	preview.custom_minimum_size = Vector2(480, 300)
	preview.col = Color(_sel.col)
	for hex: String in Data.TEAM_COLORS:
		var b := Button.new()
		b.focus_mode = Control.FOCUS_NONE
		b.custom_minimum_size = Vector2(64, 64)
		var sbn := UI.box(Color(hex), 32, 0, Color.WHITE, 4 if hex == _sel.col else 0)
		for st in ["normal", "hover", "pressed"]:
			b.add_theme_stylebox_override(st, sbn)
		b.pressed.connect(func():
			_sel.col = hex
			show_new_team())
		grid.add_child(b)
	var right := UI.vbox(10)
	h.add_child(right)
	right.add_child(preview)
	right.add_child(UI.body("You own the team and you drive car one. Your teammate drives car two.\nBetween races you spend the prize money on the car, the pit crew and people."))
	var f := _footer(v)
	var back := UI.button("BACK", "ghost", 24)
	back.pressed.connect(func(): show_start_choice())
	f.add_child(back)
	f.add_child(UI.fill())
	var go := UI.button("START THE CAREER" if _sel.get("guided", false) else "NEXT: PICK A TEAMMATE", "primary", 26)
	go.pressed.connect(func(): main.team_chosen(_sel.name, _sel.col))
	f.add_child(go)


# --- drivers ------------------------------------------------------------------

func show_pick_mate(c: Career, first: bool) -> void:
	career = c
	clear()
	_bg()
	var sub := "Car two. Their points count for the team, their wages come out of your budget."
	var v := _frame("PICK YOUR TEAMMATE", sub)
	var h := UI.hbox(16)
	v.add_child(h)
	if not first and not c.mate.is_empty():
		var keep := c.mate.duplicate()
		keep["tag"] = "Your driver last season"
		h.add_child(_driver_card(keep, "KEEP", func(): main.mate_chosen(c.mate)))
	for d in c.market:
		h.add_child(_driver_card(d, "SIGN", func(): main.mate_chosen(d)))
	v.add_child(UI.body("Pace is raw speed. Consistency is how rarely they make mistakes. Young drivers get faster every season."))
	var f := _footer(v)
	f.add_child(UI.label("Budget: %s" % Data.money(c.money), 24, UI.TEXT, "bc-700"))


func _driver_card(d: Dictionary, verb: String, cb: Callable) -> Control:
	var cv := _card(UI.PANEL, 18)
	cv[0].size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var v: VBoxContainer = cv[1]
	var top := UI.hbox(10)
	v.add_child(top)
	top.add_child(UI.swatch(Color(d.get("helmet", "ffffff")), 8, 46))
	var nv := UI.vbox(0)
	top.add_child(nv)
	nv.add_child(UI.label(d.name, 30, UI.TEXT, "bc-800"))
	nv.add_child(UI.label("Age %d" % int(d.age), 18, UI.DIM, "bc-600"))
	v.add_child(UI.label(d.get("tag", ""), 19, UI.ACCENT, "bc-700"))
	_stat(v, "PACE", float(d.pace), 100.0, UI.ACCENT, "%d" % int(d.pace))
	_stat(v, "CONSISTENCY", float(d.cons), 100.0, UI.BLUE, "%d" % int(d.cons))
	var pot := int(d.get("pot", 0))
	v.add_child(UI.label("Growing: " + ("+" + "+".repeat(clampi(pot - 1, 0, 4)) if pot > 0 else "no"), 18, UI.DIM, "bc-600"))
	v.add_child(UI.label("%s per race" % Data.money(float(d.salary)), 26, UI.TEXT, "bc-800"))
	var b := UI.button(verb, "primary", 24)
	b.pressed.connect(cb)
	v.add_child(b)
	return cv[0]


# --- sponsors -----------------------------------------------------------------

func show_pick_sponsors(c: Career) -> void:
	career = c
	clear()
	_bg()
	var v := _frame("SPONSORS", "They pay every race, plus a bonus when you hit their goal. Pick one of each.")
	if not _sel.has("sp0"):
		_sel["sp0"] = -1
		_sel["sp1"] = -1
	for slot in 2:
		v.add_child(UI.label("TITLE SPONSOR" if slot == 0 else "SECOND SPONSOR", 22, UI.DIM, "bc-700"))
		var h := UI.hbox(14)
		v.add_child(h)
		var list: Array = c.offers[slot]
		for k in list.size():
			var sp: Dictionary = list[k]
			h.add_child(_sponsor_card(sp, _sel["sp%d" % slot] == k, func():
				_sel["sp%d" % slot] = k
				show_pick_sponsors(c)))
	var f := _footer(v)
	f.add_child(UI.fill())
	var go := UI.button("SIGN THEM", "primary", 26)
	go.disabled = _sel.sp0 < 0 or _sel.sp1 < 0
	go.pressed.connect(func():
		var a: Dictionary = c.offers[0][_sel.sp0]
		var b: Dictionary = c.offers[1][_sel.sp1]
		_sel.erase("sp0")
		_sel.erase("sp1")
		main.sponsors_chosen(a, b))
	f.add_child(go)


func _sponsor_card(sp: Dictionary, selected: bool, cb: Callable) -> Control:
	var b := Button.new()
	b.focus_mode = Control.FOCUS_NONE
	b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b.custom_minimum_size = Vector2(0, 150)
	var sbn := UI.box(UI.PANEL if not selected else UI.PANEL2, 12, 16, UI.ACCENT, 3 if selected else 0)
	for st in ["normal", "pressed", "focus"]:
		b.add_theme_stylebox_override(st, sbn)
	b.add_theme_stylebox_override("hover", UI.box(UI.PANEL2, 12, 16, UI.ACCENT if selected else Color(1, 1, 1, 0.2), 3 if selected else 2))
	b.pressed.connect(cb)
	var v := UI.vbox(6)
	v.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	v.offset_left = 16
	v.offset_top = 12
	v.offset_right = -16
	v.offset_bottom = -12
	v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	b.add_child(v)
	var top := UI.hbox(10)
	top.mouse_filter = Control.MOUSE_FILTER_IGNORE
	v.add_child(top)
	top.add_child(UI.swatch(Color(sp.col), 10, 30))
	top.add_child(UI.label(sp.name, 26, UI.TEXT, "bc-800"))
	v.add_child(UI.label("%s per race" % Data.money(float(sp.pay)), 24, UI.TEXT, "bc-700"))
	v.add_child(UI.label("Goal: %s" % sp.text, 19, UI.DIM, "bc-600"))
	v.add_child(UI.label("Bonus: %s" % Data.money(float(sp.bonus)), 19, UI.GOOD, "bc-700"))
	return b


# --- HQ -----------------------------------------------------------------------

func show_hq(c: Career, t := "") -> void:
	career = c
	if t != "":
		tab = t
	clear()
	_bg()
	var m := MarginContainer.new()
	m.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	for side in ["left", "right"]:
		m.add_theme_constant_override("margin_" + side, 28)
	m.add_theme_constant_override("margin_top", 20)
	m.add_theme_constant_override("margin_bottom", 20)
	add_child(m)
	var v := UI.vbox(14)
	m.add_child(v)
	# top bar
	var top := UI.hbox(16)
	v.add_child(top)
	top.add_child(UI.swatch(Color(c.team_col), 12, 64))
	var tv := UI.vbox(0)
	top.add_child(tv)
	tv.add_child(UI.label(c.team_name.to_upper(), 40, UI.TEXT, "bc-800i"))
	tv.add_child(UI.label("%s  ·  Season %d  ·  Round %d of %d" % [c.lg().name, c.season, mini(c.round + 1, c.rounds()), c.rounds()], 20, UI.DIM, "bc-700"))
	top.add_child(UI.fill())
	var mv := UI.vbox(0)
	top.add_child(mv)
	var ml := UI.label(Data.money(float(c.money)), 40, UI.GOOD if c.money >= 0 else UI.BAD, "bc-800")
	ml.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	mv.add_child(ml)
	var bl := UI.label("BUDGET", 16, UI.DIM, "bc-700")
	bl.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	mv.add_child(bl)
	# body
	var body := UI.hbox(18)
	body.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.add_child(body)
	var nav := UI.vbox(8)
	nav.custom_minimum_size = Vector2(200, 0)
	body.add_child(nav)
	var tabs := [["overview", "OVERVIEW", ""], ["car", "CAR", "car"], ["crew", "PIT CREW", "crew"], ["drivers", "DRIVERS", "drivers"], ["sponsors", "SPONSORS", "sponsors"], ["standings", "STANDINGS", ""]]
	if tab != "overview" and tab != "standings":
		for tt in tabs:
			if tt[0] == tab and not c.has(str(tt[2])):
				tab = "overview"
	var locked := 0
	for tt in tabs:
		var feat: String = tt[2]
		if feat != "" and not c.has(feat):
			locked += 1
			continue
		var b := UI.button(tt[1], "primary" if tab == tt[0] else "dark", 22)
		b.alignment = HORIZONTAL_ALIGNMENT_LEFT
		var key: String = tt[0]
		b.pressed.connect(func(): show_hq(c, key))
		nav.add_child(b)
	if locked > 0:
		nav.add_child(UI.label("%d more open as you race" % locked, 16, UI.DIM, "bc-600"))
	nav.add_child(UI.fill())
	var guide_b := UI.button("GUIDE", "ghost", 20)
	guide_b.pressed.connect(func(): show_guide(c, func(): show_hq(c)))
	nav.add_child(guide_b)
	var menu_b := UI.button("MENU", "ghost", 20)
	menu_b.pressed.connect(func(): main.go_title())
	nav.add_child(menu_b)
	var content := UI.vbox(12)
	content.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	body.add_child(content)
	match tab:
		"overview":
			_tab_overview(content, c)
		"car":
			_tab_car(content, c)
		"crew":
			_tab_crew(content, c)
		"drivers":
			_tab_drivers(content, c)
		"sponsors":
			_tab_sponsors(content, c)
		"standings":
			_tab_standings(content, c)
	# bottom bar
	var bot := UI.hbox(14)
	v.add_child(bot)
	var td: Dictionary = TrackData.TRACKS[c.track_index()]
	bot.add_child(UI.label("NEXT:  %s, %s" % [td.name.to_upper(), td.place], 24, UI.TEXT, "bc-700"))
	bot.add_child(UI.fill())
	var go := UI.button("RACE WEEKEND  >", "primary", 30)
	go.custom_minimum_size = Vector2(300, 0)
	go.pressed.connect(func(): main.start_weekend())
	bot.add_child(go)


func _tab_overview(v: VBoxContainer, c: Career) -> void:
	var h := UI.hbox(16)
	h.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.add_child(h)
	var cv := _card(UI.PANEL, 18)
	cv[0].size_flags_horizontal = Control.SIZE_EXPAND_FILL
	h.add_child(cv[0])
	var td: Dictionary = TrackData.TRACKS[c.track_index()]
	cv[1].add_child(UI.label("NEXT RACE", 18, UI.DIM, "bc-700"))
	cv[1].add_child(UI.label(td.name.to_upper(), 36, UI.TEXT, "bc-800i"))
	cv[1].add_child(UI.label("%s  ·  %d laps" % [td.place, main.race_laps(c)], 20, UI.DIM, "bc-600"))
	var pic := UI.TrackPic.new()
	pic.custom_minimum_size = Vector2(0, 230)
	pic.size_flags_vertical = Control.SIZE_EXPAND_FILL
	pic.set_track(td)
	cv[1].add_child(pic)
	var right := UI.vbox(12)
	right.custom_minimum_size = Vector2(380, 0)
	h.add_child(right)
	var sc := _card(UI.PANEL, 18)
	right.add_child(sc[0])
	sc[1].add_child(UI.label("STANDINGS", 18, UI.DIM, "bc-700"))
	if c.round == 0:
		sc[1].add_child(UI.label("Season %d starts here" % c.season, 28, UI.TEXT, "bc-800"))
	else:
		sc[1].add_child(UI.label("%s in the %s" % [Data.ordinal(c.team_position()), c.lg().name], 28, UI.TEXT, "bc-800"))
	var promote: int = c.lg().promote
	if promote > 0:
		sc[1].add_child(UI.body("The top %d teams move up to the %s." % [promote, Data.LEAGUES[c.league + 1].name], 18))
	else:
		sc[1].add_child(UI.body("Win the teams' title to be world champions.", 18))
	if not c.last_report.is_empty():
		var lr := _card(UI.PANEL, 18)
		right.add_child(lr[0])
		lr[1].add_child(UI.label("LAST RACE", 18, UI.DIM, "bc-700"))
		lr[1].add_child(UI.label("You %s  ·  %s %s" % [Data.ordinal(int(c.last_report.pos)), c.mate.get("name", "Teammate").split(" ")[0], Data.ordinal(int(c.last_report.mate_pos))], 24, UI.TEXT, "bc-700"))
		var net := int(c.last_report.net)
		lr[1].add_child(UI.label("%s%s" % ["+" if net >= 0 else "", Data.money(float(net))], 24, UI.GOOD if net >= 0 else UI.BAD, "bc-800"))
	var tip := _card(UI.PANEL2, 18)
	right.add_child(tip[0])
	tip[1].add_child(UI.label("YOUR ENGINEER", 18, UI.ACCENT, "bc-700"))
	tip[1].add_child(UI.body(_engineer_tip(c), 19))


func _engineer_tip(c: Career) -> String:
	if c.races == 0 and c.guided:
		return "First race: you start at the back. Just drive, pass as many cars as you can, and watch the line on the road: red means brake."
	if c.races == 0:
		return "We are the slowest car here. Qualify well, look after the tyres, and spend the prize money on the car. Brake before the corner, not in it."
	var worst := ""
	var gap := -99.0
	for part in Data.PART_ORDER:
		var g := c.league_avg(part) - float(c.parts[part])
		if g > gap:
			gap = g
			worst = part
	if gap > 0.5 and c.can_upgrade(worst):
		return "Our %s is the furthest behind the field. An upgrade there is the quickest way forward." % Data.PARTS[worst].name.to_lower()
	if c.crew < 3 and c.money >= c.train_cost():
		return "A faster pit crew wins places in the pit lane. Training them is money well spent."
	return "The car is coming along. Keep scoring points with both cars."


func _tab_car(v: VBoxContainer, c: Career) -> void:
	v.add_child(UI.label("CAR DEVELOPMENT", 24, UI.TEXT, "bc-800"))
	v.add_child(UI.body("White mark: average of the other teams. Gold mark: the best of them. Upgrades are ready for the next race.", 18))
	for part: String in Data.PART_ORDER:
		var cv := _card(UI.PANEL, 14)
		v.add_child(cv[0])
		var h := UI.hbox(16)
		cv[1].add_child(h)
		var nv := UI.vbox(0)
		nv.custom_minimum_size = Vector2(230, 0)
		h.add_child(nv)
		nv.add_child(UI.label(Data.PARTS[part].name.to_upper(), 28, UI.TEXT, "bc-800"))
		nv.add_child(UI.label(Data.PARTS[part].what, 17, UI.DIM, "bc-600"))
		var lv := int(c.parts[part])
		var mv := UI.vbox(2)
		mv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		h.add_child(mv)
		var meter := UI.Meter.new(float(lv), float(Data.MAX_LEVEL), UI.ACCENT)
		meter.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		meter.custom_minimum_size = Vector2(0, 22)
		meter.marks = [[c.league_avg(part), Color.WHITE], [c.league_best(part), UI.GOLD]]
		mv.add_child(meter)
		mv.add_child(UI.label("Level %d of %d   %s" % [lv, Data.MAX_LEVEL, _part_effect(c, part)], 18, UI.DIM, "bc-600"))
		if lv < Data.MAX_LEVEL:
			var cost := c.upgrade_cost(part)
			var b := UI.button("UPGRADE  %s" % Data.money(float(cost)), "primary", 22)
			b.custom_minimum_size = Vector2(220, 0)
			b.disabled = not c.can_upgrade(part)
			b.pressed.connect(func():
				if c.upgrade(part):
					main.sfx_play("buy")
					main.save()
					show_hq(c, "car"))
			h.add_child(b)
		else:
			h.add_child(UI.label("MAXED", 22, UI.GOLD, "bc-800"))


func _part_effect(c: Career, part: String) -> String:
	var now := Data.car_params(c.parts)
	var nxt := c.parts.duplicate()
	nxt[part] = mini(int(nxt[part]) + 1, Data.MAX_LEVEL)
	var then := Data.car_params(nxt)
	match part:
		"engine":
			return "Top speed %d km/h → %d" % [int(Data.top_speed_kmh(c.parts)), int(Data.top_speed_kmh(nxt))]
		"aero":
			return "Fast-corner grip +%.1f%%" % ((then.df - now.df) / now.df * 100.0 * 0.45)
		"brakes":
			return "Braking +%.1f%%" % ((then.brake - now.brake) / now.brake * 100.0)
		"chassis":
			return "Grip +%.1f%%, tyre wear -%.1f%%" % [(then.mu - now.mu) / now.mu * 100.0, (now.wear - then.wear) / now.wear * 100.0]
	return ""


func _tab_crew(v: VBoxContainer, c: Career) -> void:
	v.add_child(UI.label("PIT CREW", 24, UI.TEXT, "bc-800"))
	var cv := _card(UI.PANEL, 18)
	v.add_child(cv[0])
	var h := UI.hbox(14)
	cv[1].add_child(h)
	for k in 5:
		h.add_child(UI.swatch(UI.ACCENT if k < c.crew else Color(1, 1, 1, 0.1), 44, 16))
	cv[1].add_child(UI.label("Level %d of 5" % c.crew, 30, UI.TEXT, "bc-800"))
	var lvl := c.crew - 1
	cv[1].add_child(UI.body("Wheels changed in %.1f s when every gun is on time. In the pit stop game the ring has to close on each wheel: a better crew gives you a bigger window (perfect ±%d ms)." % [Data.CREW.stop[lvl], int(Data.CREW.perfect[lvl] * 1000.0)], 19))
	cv[1].add_child(UI.label("Wages: %s per race" % Data.money(float(Data.CREW.upkeep[lvl])), 20, UI.DIM, "bc-700"))
	if c.crew < 5:
		var nl := c.crew
		cv[1].add_child(UI.label("Next level: %.1f s stops, wages %s per race" % [Data.CREW.stop[nl], Data.money(float(Data.CREW.upkeep[nl]))], 20, UI.TEXT, "bc-700"))
		var b := UI.button("TRAIN THE CREW  %s" % Data.money(float(c.train_cost())), "primary", 24)
		b.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
		b.disabled = c.money < c.train_cost()
		b.pressed.connect(func():
			if c.train():
				main.sfx_play("buy")
				main.save()
				show_hq(c, "crew"))
		cv[1].add_child(b)


func _tab_drivers(v: VBoxContainer, c: Career) -> void:
	v.add_child(UI.label("DRIVERS", 24, UI.TEXT, "bc-800"))
	var h := UI.hbox(16)
	v.add_child(h)
	var me := _card(UI.PANEL, 18)
	me[0].size_flags_horizontal = Control.SIZE_EXPAND_FILL
	h.add_child(me[0])
	me[1].add_child(UI.label("CAR 1", 18, UI.DIM, "bc-700"))
	me[1].add_child(UI.label("YOU", 34, UI.GOLD, "bc-800i"))
	me[1].add_child(UI.body("Owner and driver. Your speed is your own.", 18))
	me[1].add_child(UI.label("%d points this season" % int(c.drivers_pts.get("you", 0)), 22, UI.TEXT, "bc-700"))
	if not c.mate.is_empty():
		var d: Dictionary = c.mate
		var mc := _card(UI.PANEL, 18)
		mc[0].size_flags_horizontal = Control.SIZE_EXPAND_FILL
		h.add_child(mc[0])
		mc[1].add_child(UI.label("CAR 2", 18, UI.DIM, "bc-700"))
		mc[1].add_child(UI.label(d.name, 34, UI.TEXT, "bc-800i"))
		_stat(mc[1], "PACE", float(d.pace), 100.0, UI.ACCENT, "%d" % int(d.pace))
		_stat(mc[1], "CONSISTENCY", float(d.cons), 100.0, UI.BLUE, "%d" % int(d.cons))
		mc[1].add_child(UI.label("Age %d  ·  %s per race" % [int(d.age), Data.money(float(d.salary))], 20, UI.DIM, "bc-600"))
		mc[1].add_child(UI.label("%d points this season" % int(c.drivers_pts.get(d.id, 0)), 22, UI.TEXT, "bc-700"))
	v.add_child(UI.body("Your teammate's contract runs to the end of the season. You can pick again before the next one.", 18))


func _tab_sponsors(v: VBoxContainer, c: Career) -> void:
	v.add_child(UI.label("SPONSORS", 24, UI.TEXT, "bc-800"))
	var h := UI.hbox(16)
	v.add_child(h)
	for sp in c.sponsors:
		var cv := _card(UI.PANEL, 18)
		cv[0].size_flags_horizontal = Control.SIZE_EXPAND_FILL
		h.add_child(cv[0])
		var top := UI.hbox(10)
		cv[1].add_child(top)
		top.add_child(UI.swatch(Color(sp.col), 10, 34))
		top.add_child(UI.label(sp.name, 30, UI.TEXT, "bc-800"))
		cv[1].add_child(UI.label("%s per race" % Data.money(float(sp.pay)), 24, UI.TEXT, "bc-700"))
		cv[1].add_child(UI.label("Goal: %s" % sp.text, 20, UI.DIM, "bc-600"))
		cv[1].add_child(UI.label("Bonus %s  ·  hit %d times" % [Data.money(float(sp.bonus)), int(sp.get("met", 0))], 20, UI.GOOD, "bc-700"))
	v.add_child(UI.body("Sponsor deals run for the season.", 18))


func _tab_standings(v: VBoxContainer, c: Career) -> void:
	var h := UI.hbox(18)
	h.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.add_child(h)
	var tv := _card(UI.PANEL, 16)
	tv[0].size_flags_horizontal = Control.SIZE_EXPAND_FILL
	h.add_child(tv[0])
	tv[1].add_child(UI.label("TEAMS", 22, UI.DIM, "bc-700"))
	var tt := c.team_table()
	for k in tt.size():
		tv[1].add_child(_table_row(k + 1, tt[k].name, tt[k].col, "%d" % tt[k].pts, tt[k].you))
	var dv := _card(UI.PANEL, 16)
	dv[0].size_flags_horizontal = Control.SIZE_EXPAND_FILL
	h.add_child(dv[0])
	dv[1].add_child(UI.label("DRIVERS", 22, UI.DIM, "bc-700"))
	var inner := _scroll(dv[1])
	var dt := c.driver_table()
	for k in dt.size():
		inner.add_child(_table_row(k + 1, dt[k].name, dt[k].col, "%d" % dt[k].pts, dt[k].you or dt[k].get("mate", false)))


func _table_row(pos: int, name: String, col: String, right: String, hl: bool) -> Control:
	var h := UI.hbox(10)
	var pl := UI.label("%d" % pos, 20, UI.GOLD if hl else UI.DIM, "bc-800")
	pl.custom_minimum_size = Vector2(30, 0)
	pl.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	h.add_child(pl)
	h.add_child(UI.swatch(Color(col), 6, 24))
	var nl := UI.label(name, 21, UI.GOLD if hl else UI.TEXT, "bc-700")
	nl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	nl.clip_text = true
	h.add_child(nl)
	h.add_child(UI.label(right, 21, UI.TEXT, "bc-800"))
	return h


# --- race weekend -------------------------------------------------------------

func show_briefing(c: Career, laps: int, expect: String) -> void:
	career = c
	clear()
	_bg()
	var td: Dictionary = TrackData.TRACKS[c.track_index()]
	var v := _frame("ROUND %d  ·  %s" % [c.round + 1, td.name.to_upper()], "%s  ·  %s  ·  %d laps" % [td.place, c.lg().name, laps])
	var h := UI.hbox(20)
	h.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.add_child(h)
	var pic := UI.TrackPic.new()
	pic.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	pic.size_flags_vertical = Control.SIZE_EXPAND_FILL
	pic.width = 7.0
	pic.set_track(td)
	h.add_child(pic)
	var right := UI.vbox(12)
	right.custom_minimum_size = Vector2(420, 0)
	h.add_child(right)
	var cv := _card(UI.PANEL, 18)
	right.add_child(cv[0])
	if not c.has("quali"):
		cv[1].add_child(UI.label("FROM THE BACK", 26, UI.TEXT, "bc-800"))
		cv[1].add_child(UI.body("No qualifying yet: today you start last, behind 15 cars. Pass as many as you can.", 19))
		if not c.has("tyres"):
			cv[1].add_child(UI.body("No pit stops in this race. The tyres last to the flag.", 19))
		var go := UI.button("TO THE GRID  >", "primary", 28)
		go.pressed.connect(func(): main.race_from_back())
		right.add_child(go)
	else:
		cv[1].add_child(UI.label("QUALIFYING", 26, UI.TEXT, "bc-800"))
		cv[1].add_child(UI.body("Two flying laps on your own. Your best one sets your place on the grid. Your teammate's lap is done for you.", 19))
		cv[1].add_child(UI.label("Engineer's guess: %s" % expect, 20, UI.ACCENT, "bc-700"))
		var q := UI.button("DRIVE QUALIFYING", "primary", 28)
		q.pressed.connect(func(): main.start_quali())
		right.add_child(q)
		var s := UI.button("SKIP (USE AN AVERAGE LAP)", "ghost", 20)
		s.pressed.connect(func(): main.skip_quali())
		right.add_child(s)
	var f := _footer(v)
	var back := UI.button("BACK TO HQ", "ghost", 22)
	back.pressed.connect(func(): main.go_hq())
	f.add_child(back)


func show_grid(c: Career, grid: Array, my_time: float) -> void:
	clear()
	_bg()
	var me_pos := 0
	for k in grid.size():
		if grid[k].id == "you":
			me_pos = k + 1
	var v := _frame("QUALIFYING RESULT", "You start %s.  Your lap: %s" % [Data.ordinal(me_pos), Data.lap_time(my_time)])
	var cols := UI.hbox(18)
	cols.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.add_child(cols)
	var half := int(ceil(grid.size() / 2.0))
	var best: float = grid[0].time
	for side in 2:
		var cv := _card(UI.PANEL, 14)
		cv[0].size_flags_horizontal = Control.SIZE_EXPAND_FILL
		cols.add_child(cv[0])
		for k in range(side * half, mini((side + 1) * half, grid.size())):
			var g: Dictionary = grid[k]
			var right := Data.lap_time(g.time) if k == 0 else "+%.3f" % (g.time - best)
			cv[1].add_child(_table_row(k + 1, "%s  (%s)" % [g.name, g.team_name], g.col.to_html(false), right, g.id == "you" or g.get("is_mate", false)))
	var f := _footer(v)
	f.add_child(UI.fill())
	if c.has("tyres"):
		var go := UI.button("RACE STRATEGY  >", "primary", 28)
		go.pressed.connect(func(): main.show_strategy())
		f.add_child(go)
	else:
		f.add_child(UI.label("No pit stops this time", 22, UI.DIM, "bc-700"))
		var go2 := UI.button("START THE RACE  >", "primary", 28)
		go2.pressed.connect(func(): main.start_race())
		f.add_child(go2)


func show_strategy(c: Career, laps: int, plan: Dictionary, life: Dictionary, plans: Array) -> void:
	clear()
	_bg()
	var v := _frame("STRATEGY", "Two different tyres in every race: everyone stops once. Which two, and when?")
	var lifebar := UI.hbox(24)
	v.add_child(lifebar)
	for t: String in ["S", "M", "H"]:
		var tv := UI.hbox(8)
		lifebar.add_child(tv)
		tv.add_child(UI.label(t, 30, Color(Data.TYRES[t].col), "bc-800"))
		var info := UI.vbox(-4)
		tv.add_child(info)
		info.add_child(UI.label(Data.TYRES[t].name.to_upper(), 20, UI.TEXT, "bc-700"))
		var speed_txt: String = {"S": "fastest", "M": "in between", "H": "slowest"}[t]
		info.add_child(UI.label("%s, lasts ~%.1f laps" % [speed_txt, float(life[t])], 17, UI.DIM, "bc-600"))
	var you: Dictionary = plan.you
	var custom := bool(_sel.get("custom", false))
	v.add_child(UI.label("YOUR PLAN", 20, UI.DIM, "bc-700"))
	var row := UI.hbox(12)
	v.add_child(row)
	for k in plans.size():
		var pl: Dictionary = plans[k]
		var on: bool = not custom and you.tyre == pl.tyre and you.next == pl.next and int(you.lap) == int(pl.lap)
		row.add_child(_plan_card(pl, laps, k == 0, on, func():
			_sel["custom"] = false
			plan["you"] = {"tyre": pl.tyre, "lap": pl.lap, "next": pl.next}
			main.show_strategy()))
	var ch := UI.hbox(12)
	v.add_child(ch)
	var cb := UI.button("MY OWN PLAN" if not custom else "BACK TO THE PLANS", "ghost", 20)
	cb.pressed.connect(func():
		_sel["custom"] = not custom
		main.show_strategy())
	ch.add_child(cb)
	if custom:
		var cv := _card(UI.PANEL, 14)
		cv[0].size_flags_horizontal = Control.SIZE_EXPAND_FILL
		v.add_child(cv[0])
		var line := UI.hbox(14)
		cv[1].add_child(line)
		line.add_child(UI.label("START ON", 18, UI.DIM, "bc-700"))
		line.add_child(_tyre_pick(you, "tyre", func(): main.show_strategy()))
		line.add_child(UI.label("STOP AFTER LAP", 18, UI.DIM, "bc-700"))
		var minus := UI.button("-", "dark", 22)
		minus.custom_minimum_size = Vector2(44, 40)
		minus.pressed.connect(func():
			you.lap = maxi(int(you.lap) - 1, 1)
			main.show_strategy())
		line.add_child(minus)
		line.add_child(UI.label("%d" % int(you.lap), 30, UI.TEXT, "bc-800"))
		var plus := UI.button("+", "dark", 22)
		plus.custom_minimum_size = Vector2(44, 40)
		plus.pressed.connect(func():
			you.lap = mini(int(you.lap) + 1, laps - 1)
			main.show_strategy())
		line.add_child(plus)
		line.add_child(UI.label("THEN", 18, UI.DIM, "bc-700"))
		line.add_child(_tyre_pick(you, "next", func(): main.show_strategy()))
		var warn := _plan_warning(you, laps, life)
		cv[1].add_child(UI.label(warn if warn != "" else "Plan: %s for %d laps, then %s for %d." % [Data.TYRES[you.tyre].name, int(you.lap), Data.TYRES[you.next].name, laps - int(you.lap)], 18, UI.BAD if warn != "" else UI.TEXT, "bc-700"))
	# teammate
	var mate_line := UI.hbox(10)
	v.add_child(mate_line)
	var mp: Dictionary = plan.mate
	mate_line.add_child(UI.label("%s:" % c.mate.get("name", "Teammate").split(" ")[0].to_upper(), 20, UI.TEXT, "bc-800"))
	if c.guided and c.season == 1:
		mate_line.add_child(UI.label("I'll look after your teammate's plan: %s → %s, stop after lap %d." % [Data.TYRES[mp.tyre].name, Data.TYRES[mp.next].name, int(mp.lap)], 18, UI.DIM, "bc-600"))
	else:
		for k in plans.size():
			var pl: Dictionary = plans[k]
			var on: bool = mp.tyre == pl.tyre and mp.next == pl.next and int(mp.lap) == int(pl.lap)
			var b := UI.button("%s → %s" % [pl.tyre, pl.next], "primary" if on else "dark", 18)
			b.pressed.connect(func():
				plan["mate"] = {"tyre": pl.tyre, "lap": pl.lap, "next": pl.next}
				main.show_strategy())
			mate_line.add_child(b)
	var f := _footer(v)
	f.add_child(UI.label("Race: %d laps  ·  In the race press B (or BOX) to come in" % laps, 20, UI.DIM, "bc-700"))
	f.add_child(UI.fill())
	var go := UI.button("START THE RACE  >", "primary", 28)
	go.pressed.connect(func():
		_sel.erase("custom")
		main.start_race())
	f.add_child(go)


func _plan_warning(p: Dictionary, laps: int, life: Dictionary) -> String:
	if p.tyre == p.next:
		return "Same tyre twice breaks the two-tyre rule: 20 s penalty."
	if float(p.lap) > float(life[p.tyre]) + 0.6:
		return "The first set will be worn out before the stop."
	if float(laps - int(p.lap)) > float(life[p.next]) + 0.6:
		return "The second set will not last to the flag."
	return ""


func _plan_card(pl: Dictionary, laps: int, best: bool, on: bool, cb: Callable) -> Control:
	var b := Button.new()
	b.focus_mode = Control.FOCUS_NONE
	b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b.custom_minimum_size = Vector2(0, 214)
	var sbn := UI.box(UI.PANEL2 if on else UI.PANEL, 12, 14, UI.ACCENT, 3 if on else 0)
	for st in ["normal", "pressed", "focus"]:
		b.add_theme_stylebox_override(st, sbn)
	b.add_theme_stylebox_override("hover", UI.box(UI.PANEL2, 12, 14, UI.ACCENT if on else Color(1, 1, 1, 0.2), 3 if on else 2))
	b.pressed.connect(cb)
	var v := UI.vbox(6)
	v.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	v.offset_left = 14
	v.offset_top = 10
	v.offset_right = -14
	v.offset_bottom = -10
	v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	b.add_child(v)
	var top := UI.hbox(8)
	top.mouse_filter = Control.MOUSE_FILTER_IGNORE
	v.add_child(top)
	top.add_child(UI.label(str(pl.name).to_upper(), 22, UI.TEXT, "bc-800"))
	top.add_child(UI.fill())
	if best:
		top.add_child(UI.label("ROSA'S PICK", 16, UI.GOLD, "bc-800"))
	v.add_child(UI.label("%s → %s" % [Data.TYRES[pl.tyre].name, Data.TYRES[pl.next].name], 20, UI.TEXT, "bc-700"))
	var bar := PlanBar.new()
	bar.laps = laps
	bar.stop = int(pl.lap)
	bar.a = Color(Data.TYRES[pl.tyre].col)
	bar.b = Color(Data.TYRES[pl.next].col)
	bar.custom_minimum_size = Vector2(0, 30)
	bar.mouse_filter = Control.MOUSE_FILTER_IGNORE
	v.add_child(bar)
	var why := UI.body(str(pl.get("why", "")), 16, UI.DIM)
	why.mouse_filter = Control.MOUSE_FILTER_IGNORE
	v.add_child(why)
	v.add_child(UI.label("Stop after lap %d" % int(pl.lap), 18, UI.TEXT, "bc-700"))
	var d: float = pl.delta
	var dt := "about %.1f s slower" % d
	if best:
		dt = "fastest"
	elif d < 0.05:
		dt = "just as fast"
	v.add_child(UI.label(dt, 18, UI.GOOD if d < 0.05 else UI.DIM, "bc-700"))
	return b


func _tyre_pick(p: Dictionary, key: String, after: Callable) -> Control:
	var h := UI.hbox(8)
	for t: String in ["S", "M", "H"]:
		var b := UI.button("%s  %s" % [t, Data.TYRES[t].name.to_upper()], "primary" if p[key] == t else "dark", 20)
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b.pressed.connect(func():
			p[key] = t
			after.call())
		h.add_child(b)
	return h


func show_results(c: Career, res: Dictionary, rep: Dictionary) -> void:
	clear()
	_bg()
	var me := {}
	for row in res.rows:
		if row.is_player:
			me = row
	var head := "YOU FINISHED %s" % Data.ordinal(int(me.get("pos", 0))).to_upper()
	if int(me.get("pos", 0)) == 1:
		head = "YOU WON!"
	var sub := "%d points for the team  ·  fastest lap %s by %s" % [int(rep.points), Data.lap_time(res.best_lap), res.best_by]
	var v := _frame(head, sub)
	var h := UI.hbox(18)
	h.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.add_child(h)
	var tv := _card(UI.PANEL, 12)
	tv[0].size_flags_horizontal = Control.SIZE_EXPAND_FILL
	h.add_child(tv[0])
	var inner := _scroll(tv[1])
	for row in res.rows:
		var right := "WINNER" if row.pos == 1 else ("+%d LAP" % row.lapped if row.lapped > 0 else "+%.1f" % row.gap)
		if row.penalty > 0.0:
			right += "  (+20 s)"
		var pts: int = Data.POINTS[row.pos - 1] if row.pos <= Data.POINTS.size() else 0
		var line := _table_row(row.pos, "%s  ·  %s" % [row.name, row.team_name], row.col.to_html(false), "%s   %s" % [right, ("%d pts" % pts) if pts > 0 else ""], row.is_player or row.is_mate)
		inner.add_child(line)
	var right_v := UI.vbox(12)
	right_v.custom_minimum_size = Vector2(400, 0)
	h.add_child(right_v)
	var mv := _card(UI.PANEL, 18)
	right_v.add_child(mv[0])
	mv[1].add_child(UI.label("MONEY", 18, UI.DIM, "bc-700"))
	mv[1].add_child(_money_line("Prize money", int(rep.prize)))
	for l in rep.lines:
		mv[1].add_child(_money_line(l[0], int(l[1])))
	for g in rep.goals:
		mv[1].add_child(_money_line(("✓ " if g.ok else "✗ ") + g.text, int(g.bonus) if g.ok else 0, not g.ok))
	mv[1].add_child(_money_line("Teammate's wages", -int(rep.salary)))
	mv[1].add_child(_money_line("Pit crew wages", -int(rep.upkeep)))
	mv[1].add_child(_money_line("Travel and running", -int(rep.running)))
	var net := int(rep.net)
	var nl := UI.label("%s%s" % ["+" if net >= 0 else "", Data.money(float(net))], 36, UI.GOOD if net >= 0 else UI.BAD, "bc-800")
	nl.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	mv[1].add_child(nl)
	var f := _footer(v)
	var fb := UI.button("HOW WAS IT?", "ghost", 20)
	fb.pressed.connect(func(): main.feedback("yaris-sonu"))
	f.add_child(fb)
	f.add_child(UI.fill())
	var go := UI.button("CONTINUE  >", "primary", 28)
	go.pressed.connect(func(): main.after_results())
	f.add_child(go)


func _money_line(text: String, amount: int, dim := false) -> Control:
	var h := UI.hbox(8)
	var l := UI.label(text, 18, UI.DIM if dim else UI.TEXT, "bc-600")
	l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	l.clip_text = true
	h.add_child(l)
	var col := UI.GOOD if amount > 0 else (UI.BAD if amount < 0 else UI.DIM)
	h.add_child(UI.label(("+" if amount > 0 else "") + Data.money(float(amount)) if amount != 0 else "-", 18, col, "bc-700"))
	return h


func show_season_end(c: Career, sm: Dictionary) -> void:
	clear()
	_bg()
	var head := "SEASON %d IS OVER" % c.season
	var sub := "Your team finished %s in the %s." % [Data.ordinal(int(sm.pos)), sm.league]
	var v := _frame(head, sub)
	var cv := _card(UI.PANEL2, 22)
	v.add_child(cv[0])
	if sm.champion:
		cv[1].add_child(UI.label("WORLD CHAMPIONS!", 52, UI.GOLD, "bc-800i"))
		cv[1].add_child(UI.body("From the back of the grid to the very top. Defend the title next season.", 20))
	elif sm.up:
		cv[1].add_child(UI.label("PROMOTED TO THE %s!" % sm.next_league.to_upper(), 44, UI.GOOD, "bc-800i"))
		cv[1].add_child(UI.body("Faster rivals, bigger prize money, richer sponsors. Your car will feel slow again: keep developing it.", 20))
	else:
		cv[1].add_child(UI.label("ANOTHER YEAR IN THE %s" % sm.league.to_upper(), 40, UI.TEXT, "bc-800i"))
		var need: int = c.lg().promote
		if need > 0:
			cv[1].add_child(UI.body("Finish in the top %d to move up. The other teams will keep developing too." % need, 20))
	cv[1].add_child(UI.label("Season prize: %s" % Data.money(float(sm.prize)), 28, UI.GOOD, "bc-800"))
	var h := UI.hbox(18)
	h.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.add_child(h)
	var tv := _card(UI.PANEL, 16)
	tv[0].size_flags_horizontal = Control.SIZE_EXPAND_FILL
	h.add_child(tv[0])
	tv[1].add_child(UI.label("TEAMS", 22, UI.DIM, "bc-700"))
	var tt := c.team_table()
	for k in tt.size():
		tv[1].add_child(_table_row(k + 1, tt[k].name, tt[k].col, "%d" % tt[k].pts, tt[k].you))
	var dv := _card(UI.PANEL, 16)
	dv[0].size_flags_horizontal = Control.SIZE_EXPAND_FILL
	h.add_child(dv[0])
	dv[1].add_child(UI.label("DRIVERS", 22, UI.DIM, "bc-700"))
	var dt := c.driver_table()
	for k in mini(dt.size(), 8):
		dv[1].add_child(_table_row(k + 1, dt[k].name, dt[k].col, "%d" % dt[k].pts, dt[k].you or dt[k].get("mate", false)))
	var f := _footer(v)
	var fb := UI.button("HOW WAS IT?", "ghost", 20)
	fb.pressed.connect(func(): main.feedback("sezon-sonu"))
	f.add_child(fb)
	f.add_child(UI.fill())
	var go := UI.button("NEXT SEASON  >", "primary", 28)
	go.pressed.connect(func(): main.next_season())
	f.add_child(go)


# --- settings and pause ---------------------------------------------------------

func show_settings(back: Callable, as_overlay := false) -> void:
	if not as_overlay:
		clear()
		_bg()
	else:
		var dim := ColorRect.new()
		dim.color = Color(0, 0, 0, 0.7)
		dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		add_child(dim)
	var v := _frame("SETTINGS", "Driving help. Turn things off as you get faster.")
	var s: Dictionary = main.settings
	var rows := [
		["line", "Racing line on the track", [["off", "OFF"], ["brake", "BRAKING ZONES"], ["full", "FULL"]]],
		["abs", "Anti-lock brakes", [[false, "OFF"], [true, "ON"]]],
		["tc", "Traction control", [[false, "OFF"], [true, "ON"]]],
		["steer", "Steering help", [[false, "OFF"], [true, "ON"]]],
		["rivals", "Rival drivers", [["easy", "EASY"], ["normal", "NORMAL"], ["hard", "HARD"]]],
		["length", "Race length", [["short", "SHORT"], ["normal", "NORMAL"], ["long", "LONG"]]],
		["zoom", "Camera", [["near", "NEAR"], ["normal", "NORMAL"], ["far", "FAR"]]],
		["graphics", "Graphics (next session)", [["low", "FAST"], ["high", "WITH SHADOWS"]]],
		["sound", "Sound", [[false, "OFF"], [true, "ON"]]],
	]
	for r in rows:
		var h := UI.hbox(12)
		v.add_child(h)
		var l := UI.label(r[1], 24, UI.TEXT, "bc-700")
		l.custom_minimum_size = Vector2(340, 0)
		h.add_child(l)
		for opt in r[2]:
			var key: String = r[0]
			var val = opt[0]
			var b := UI.button(opt[1], "primary" if s.get(key) == val else "dark", 20)
			b.custom_minimum_size = Vector2(150, 0)
			b.pressed.connect(func():
				s[key] = val
				main.save_settings()
				show_settings(back, as_overlay))
			h.add_child(b)
	v.add_child(UI.body("Keyboard: arrows or WASD to drive, B to call the pit, 1 2 3 to pick tyres, Space in the pit stop, Esc to pause. A gamepad works too.", 18))
	var f := _footer(v)
	var ok := UI.button("DONE", "primary", 26)
	ok.pressed.connect(back)
	f.add_child(ok)


func show_pause(mode: int) -> void:
	clear()
	var dim := ColorRect.new()
	dim.color = Color(0, 0, 0, 0.6)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(dim)
	var c := CenterContainer.new()
	c.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(c)
	var v := UI.vbox(12)
	v.custom_minimum_size = Vector2(380, 0)
	c.add_child(v)
	v.add_child(UI.label("PAUSED", 56, UI.TEXT, "bc-800i"))
	var r := UI.button("RESUME", "primary", 28)
	r.pressed.connect(func(): main.resume())
	v.add_child(r)
	var s := UI.button("SETTINGS", "ghost", 24)
	s.pressed.connect(func(): show_settings(func(): show_pause(mode), true))
	v.add_child(s)
	var gd := UI.button("GUIDE", "ghost", 24)
	gd.pressed.connect(func(): show_guide(main.career, func(): show_pause(mode), true))
	v.add_child(gd)
	var fb := UI.button("HOW WAS IT?", "ghost", 22)
	fb.pressed.connect(func(): main.feedback("mola"))
	v.add_child(fb)
	if mode == Race.QUALI:
		var q := UI.button("END QUALIFYING", "dark", 22)
		q.pressed.connect(func(): main.abort_session())
		v.add_child(q)
	elif mode == Race.RACE:
		var q := UI.button("RETIRE FROM THE RACE", "dark", 22)
		q.pressed.connect(func(): _dialog("Retire?", "Your car stops here and is classified last. Your teammate's result still counts.", "RETIRE", func(): main.abort_session()))
		v.add_child(q)


func show_message(title: String, text: String, ok_text: String, ok: Callable) -> void:
	clear()
	_bg()
	var c := CenterContainer.new()
	c.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(c)
	var cv := _card(UI.PANEL, 28)
	cv[0].custom_minimum_size = Vector2(640, 0)
	c.add_child(cv[0])
	cv[1].add_child(UI.label(title, 44, UI.TEXT, "bc-800i"))
	cv[1].add_child(UI.body(text, 21))
	var b := UI.button(ok_text, "primary", 26)
	b.pressed.connect(ok)
	cv[1].add_child(b)


# --- small drawing helpers ------------------------------------------------------

# --- the guide book ---------------------------------------------------------------

func show_guide(c: Career, back: Callable, as_overlay := false, topic := "") -> void:
	clear()
	if as_overlay:
		var dim := ColorRect.new()
		dim.color = Color(0.03, 0.04, 0.05, 0.94)
		dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		add_child(dim)
	else:
		_bg()
	var keys := Guide.book(c)
	if topic == "" or not keys.has(topic):
		topic = keys[0]
	var v := _frame("GUIDE", "Everything your race engineer has told you so far." if c != null and c.guided and c.season == 1 else "Formula 1 in short, for beginners.")
	var h := UI.hbox(20)
	h.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.add_child(h)
	var list := _scroll(h)
	list.get_parent().custom_minimum_size = Vector2(280, 0)
	list.get_parent().size_flags_horizontal = Control.SIZE_FILL
	for k: String in keys:
		var b := UI.button(str(Guide.TOPICS[k].title), "primary" if k == topic else "dark", 20)
		b.alignment = HORIZONTAL_ALIGNMENT_LEFT
		b.pressed.connect(func(): show_guide(c, back, as_overlay, k))
		list.add_child(b)
	var right := _scroll(h)
	var pv := Guide.make_panel(topic, main.is_touch(), 640.0)
	right.add_child(pv[0])
	var f := _footer(v)
	var bb := UI.button("BACK", "ghost", 24)
	bb.pressed.connect(back)
	f.add_child(bb)


class Backdrop extends Control:
	var alpha := 1.0

	func _ready() -> void:
		mouse_filter = Control.MOUSE_FILTER_STOP

	func _draw() -> void:
		draw_rect(Rect2(Vector2.ZERO, size), Color(UI.BG, alpha))
		var step := 46.0
		var x := -size.y
		while x < size.x:
			draw_line(Vector2(x, size.y), Vector2(x + size.y, 0), Color(1, 1, 1, 0.018 * alpha), 14.0)
			x += step


class Shade extends Control:
	## Darkens the left of the title screen so the text reads over the race.
	func _ready() -> void:
		mouse_filter = Control.MOUSE_FILTER_IGNORE

	func _draw() -> void:
		var w := size.x
		var cols := PackedColorArray([Color(0.04, 0.05, 0.06, 0.92), Color(0.04, 0.05, 0.06, 0.0), Color(0.04, 0.05, 0.06, 0.0), Color(0.04, 0.05, 0.06, 0.92)])
		draw_polygon(PackedVector2Array([Vector2(0, 0), Vector2(w * 0.75, 0), Vector2(w * 0.75, size.y), Vector2(0, size.y)]), cols)


class CarPreview extends SubViewportContainer:
	## Your car in 3D, turning slowly on a small round floor.
	var col := Color.ORANGE
	var vp: SubViewport
	var car: CarModel
	var _a := 0.6

	func _ready() -> void:
		stretch = true
		mouse_filter = Control.MOUSE_FILTER_IGNORE
		vp = SubViewport.new()
		vp.own_world_3d = true
		vp.transparent_bg = true
		vp.msaa_3d = Viewport.MSAA_4X
		add_child(vp)
		var env := Environment.new()
		env.background_mode = Environment.BG_CLEAR_COLOR
		env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
		env.ambient_light_color = Color(0.8, 0.86, 1.0)
		env.ambient_light_energy = 0.55
		var we := WorldEnvironment.new()
		we.environment = env
		vp.add_child(we)
		var sun := DirectionalLight3D.new()
		sun.rotation_degrees = Vector3(-50, 35, 0)
		sun.light_energy = 0.85
		vp.add_child(sun)
		var rim := DirectionalLight3D.new()
		rim.rotation_degrees = Vector3(-20, 200, 0)
		rim.light_energy = 0.35
		vp.add_child(rim)
		var mb := MB.new()
		var seg := 48
		for k in seg:
			var a0 := TAU * k / seg
			var a1 := TAU * (k + 1) / seg
			mb.tri(Vector3.ZERO, Vector3(cos(a0), 0, sin(a0)) * 3.7, Vector3(cos(a1), 0, sin(a1)) * 3.7, Vector3.UP, Color("2a2f37"))
		var floor_m := StandardMaterial3D.new()
		floor_m.vertex_color_use_as_albedo = true
		floor_m.vertex_color_is_srgb = true
		floor_m.roughness = 0.6
		vp.add_child(mb.instance(floor_m))
		car = CarModel.new()
		var c2 := Color.WHITE if col.get_luminance() < 0.6 else Color("1b1d22")
		car.build(col, c2, Color.WHITE, "S", false)
		vp.add_child(car)
		var cam := Camera3D.new()
		cam.fov = 30
		vp.add_child(cam)
		cam.position = Vector3(0, 3.6, 8.6)
		cam.look_at(Vector3(0, 0.1, 0), Vector3.UP)
		cam.current = true

	func _process(delta: float) -> void:
		if car:
			_a += delta * 0.45
			car.rotation = Vector3(0, _a, 0)
			for w: Node3D in car.wheels:
				w.rotation = Vector3(0, 0, 0)


class PlanBar extends Control:
	## The race lap by lap in the tyre colours, with the stop marked.
	var laps := 5
	var stop := 2
	var a := Color.WHITE
	var b := Color.WHITE

	func _draw() -> void:
		var w := size.x / float(laps)
		for k in laps:
			var col := a if k < stop else b
			var r := Rect2(Vector2(w * k + (4.0 if k == stop else 1.0), 4), Vector2(w - (5.0 if k == stop else 2.0), size.y - 8))
			draw_rect(r, Color(col, 0.85))
		var x := w * stop
		draw_line(Vector2(x, 0), Vector2(x, size.y), UI.TEXT, 2.0)
