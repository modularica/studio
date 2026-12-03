class_name Guide
extends RefCounted
## The race engineer's guide. Short cards that explain one thing at a time,
## shown the first time it matters (a guided first season opens the game's
## parts one by one), and the guide book with all of them. Written for
## someone who has never watched Formula 1.

const ENGINEER := "ROSA  ·  YOUR RACE ENGINEER"

## title, lines, picture ("" / controls / tyres / points / parts / ring), button
const TOPICS := {
	"welcome": {"title": "Welcome to the team!", "pic": "", "ok": "LET'S GO", "lines": [
		"I'm Rosa, your race engineer.",
		"You own the smallest team in the Junior Cup, and you drive car 1.",
		"We start at the back of the grid. I'll show you one new thing at a time, right when you need it."]},
	"drive": {"title": "How to drive", "pic": "controls", "ok": "GOT IT", "lines": [
		"Hold GAS to go, BRAKE to slow down, and steer left and right.",
		"The line on the road shows the fast way round: red means brake, green means gas.",
		"Grass and gravel are slow. Keep the car on the grey."]},
	"race1": {"title": "Your first race", "pic": "", "ok": "START", "lines": [
		"Today you start last, so there are 15 cars to pass.",
		"Brake early, turn in, and get back on the gas when the line turns green.",
		"No pit stops today. Just drive and have fun!"]},
	"points": {"title": "Points and prize money", "pic": "points", "ok": "GOT IT", "lines": [
		"The first 10 cars score points: 25 for a win, then 18, 15, 12, down to 1 for tenth.",
		"Your points and your teammate's are added up for the team. The team with the most points wins the season.",
		"Every race also pays prize money: the better the place, the more money."]},
	"money": {"title": "Money", "pic": "", "ok": "GOT IT", "lines": [
		"Money in: prize money for both cars, and the sponsors' payments.",
		"Money out: your teammate's wages, the pit crew's wages, and travel.",
		"What is left you spend on the car and the crew."]},
	"car": {"title": "Make the car faster", "pic": "parts", "ok": "SHOW ME THE CAR", "lines": [
		"Your money buys upgrades for four parts of the car.",
		"The white mark shows where the other teams are. Upgrade the part that is furthest behind first."]},
	"quali": {"title": "Qualifying", "pic": "", "ok": "GOT IT", "lines": [
		"Before the race you drive two fast laps on your own.",
		"Your best lap decides where you start: the fastest lap starts at the front.",
		"A good lap here means fewer cars to pass in the race."]},
	"sponsors": {"title": "Sponsors", "pic": "", "ok": "SHOW ME", "lines": [
		"Our two sponsors pay us every race.",
		"Each one has a goal, like \"Finish in the top 8\". Hit it and they pay a bonus.",
		"Next season you choose the sponsors yourself."]},
	"tyres": {"title": "Tyres", "pic": "tyres", "ok": "GOT IT", "lines": [
		"There are three kinds of tyre. Soft is the fastest but wears out first. Hard is the slowest but lasts the longest. Medium is in between.",
		"A worn-out tyre slides and costs seconds every lap."]},
	"rule": {"title": "The two-tyre rule", "pic": "", "ok": "GOT IT", "lines": [
		"In every race you must use two different kinds of tyre.",
		"So everyone comes into the pit lane once for a new set. Forget it and you get 20 seconds added to your time.",
		"Your job: pick which two, and on which lap to change."]},
	"strategy": {"title": "Pick a plan", "pic": "", "ok": "GOT IT", "lines": [
		"Each bar is the race, lap by lap, in the colour of the tyre. The gap is your pit stop.",
		"The number shows how much slower a plan should be than the best one.",
		"Not sure? Take my pick."]},
	"tyrebox": {"title": "Watch your tyres", "pic": "", "ok": "START", "lines": [
		"Bottom left are your tyres. The number is how much grip is left.",
		"When it gets low, the car starts to slide: time for new ones.",
		"I'll call you on the radio when your plan says stop."]},
	"box": {"title": "Box, box!", "pic": "", "ok": "GOT IT", "lines": [
		"\"Box\" means come into the pits. Press B or tap BOX this lap.",
		"At the pit entry the car steers into the pit lane by itself, slows to the speed limit and stops at our garage.",
		"You can choose the new tyres with 1, 2, 3 or the buttons next to BOX."]},
	"pitgame": {"title": "The pit stop", "pic": "ring", "ok": "READY", "lines": [
		"The crew changes the four tyres, one wheel after another.",
		"A yellow ring closes on each wheel. Press SPACE or tap the screen when it meets the white circle.",
		"Good timing means a quicker stop."]},
	"crew": {"title": "The pit crew", "pic": "", "ok": "SHOW ME", "lines": [
		"A trained crew changes tyres faster, and the rings get easier to hit.",
		"Training costs money once, and a better crew earns more every race."]},
	"drivers": {"title": "Your teammate", "pic": "", "ok": "SHOW ME", "lines": [
		"Your teammate drives car 2. Their points count for the team too.",
		"PACE is speed. CONSISTENCY is how rarely they make mistakes. Young drivers get faster every season.",
		"I signed them for this season. Next season you choose."]},
	"season": {"title": "End of the season", "pic": "", "ok": "GOT IT", "lines": [
		"The top two teams move up a league: Junior Cup, then Grand Prix Series, then the World Championship.",
		"From now on you choose your teammate and your sponsors yourself.",
		"Forgot something? The GUIDE button in the team HQ has everything I told you."]},
	"slipstream": {"title": "Slipstream", "pic": "", "ok": "GOT IT", "lines": [
		"Close behind another car the air has already been pushed aside, so you go faster on the straights. You see SLIPSTREAM on the screen.",
		"Use it to catch up, then pull out to the side and pass.",
		"Very close behind in a corner the air is bumpy, and you have a little less grip."]},
	"hills": {"title": "Hills", "pic": "", "ok": "GOT IT", "lines": [
		"Uphill the car slows down, downhill it speeds up.",
		"Over the top of a hill the car gets light and has less grip. Careful if a corner is there.",
		"On the mini map high parts are yellow and low parts are blue."]},
}

## The guide book: topic and the feature that has to be open to show it.
const BOOK := [["drive", ""], ["points", ""], ["money", ""], ["car", "car"], ["quali", "quali"],
	["sponsors", "sponsors"], ["tyres", "tyres"], ["rule", "tyres"], ["strategy", "tyres"],
	["box", "tyres"], ["pitgame", "tyres"], ["crew", "crew"], ["drivers", "drivers"],
	["season", ""], ["slipstream", ""], ["hills", ""]]


static func book(c: Career) -> Array:
	var out: Array = []
	for it: Array in BOOK:
		var f: String = it[1]
		if c == null or f == "" or c.has(f):
			out.append(it[0])
	return out


## Shows a card over `parent`; `closed` fires with the button's id.
static func card(parent: Control, key: String, touch := false, second := "") -> Card:
	var c := Card.new()
	c.key = key
	c.touch = touch
	c.second = second
	parent.add_child(c)
	return c


## The card itself: the engineer, the title, the lines and the picture.
## Returns [PanelContainer, VBoxContainer] so buttons can be added below.
static func make_panel(key: String, touch: bool, width: float) -> Array:
	var t: Dictionary = TOPICS[key]
	var panel := UI.panel(UI.PANEL2, 16, 26)
	panel.custom_minimum_size = Vector2(width, 0)
	var v := UI.vbox(14)
	panel.add_child(v)
	var head := UI.hbox(16)
	v.add_child(head)
	var face := Face.new()
	face.custom_minimum_size = Vector2(64, 64)
	head.add_child(face)
	var hv := UI.vbox(0)
	head.add_child(hv)
	hv.add_child(UI.label(ENGINEER, 16, UI.ACCENT, "bc-800"))
	hv.add_child(UI.label(t.title, 40, UI.TEXT, "bc-800i"))
	var lines: Array = t.lines
	for ln: String in lines:
		var l := UI.body(ln, 21, UI.TEXT)
		l.custom_minimum_size = Vector2(width - 60.0, 0)
		v.add_child(l)
	match str(t.pic):
		"controls":
			var p := Controls.new()
			p.touch = touch
			v.add_child(p)
		"tyres":
			v.add_child(Tyres.new())
		"points":
			v.add_child(Points.new())
		"parts":
			v.add_child(Parts.new())
		"ring":
			v.add_child(Ring.new())
	return [panel, v]


class Card extends Control:
	## A card from the engineer: dims what is behind it and waits for a tap.
	signal closed(choice: String)
	var key := ""
	var touch := false
	var second := ""        # optional second button (its text)
	var _done := false

	func _ready() -> void:
		set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		mouse_filter = Control.MOUSE_FILTER_STOP
		var dim := ColorRect.new()
		dim.color = Color(0, 0, 0, 0.55)
		dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		add_child(dim)
		var cc := CenterContainer.new()
		cc.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		add_child(cc)
		var vs := get_viewport_rect().size
		var pv := Guide.make_panel(key, touch, minf(700.0, vs.x - 40.0))
		cc.add_child(pv[0])
		var v: VBoxContainer = pv[1]
		var t: Dictionary = Guide.TOPICS[key]
		var f := UI.hbox(12)
		v.add_child(f)
		if second != "":
			var sb := UI.button(second, "ghost", 20)
			sb.pressed.connect(func(): _close("second"))
			f.add_child(sb)
		f.add_child(UI.fill())
		var ok := UI.button(str(t.ok), "primary", 26)
		ok.custom_minimum_size = Vector2(200, 0)
		ok.pressed.connect(func(): _close("ok"))
		f.add_child(ok)

	func _close(choice: String) -> void:
		if _done:
			return
		_done = true
		queue_free()
		closed.emit(choice)

	func _unhandled_input(event: InputEvent) -> void:
		if _done:
			return
		var go := false
		if event is InputEventKey and event.pressed and not event.echo:
			go = event.keycode in [KEY_ENTER, KEY_KP_ENTER, KEY_SPACE]
		elif event is InputEventJoypadButton and event.pressed:
			go = event.button_index == JOY_BUTTON_A
		if go:
			get_viewport().set_input_as_handled()
			_close("ok")


class Face extends Control:
	## Rosa: a round face with a headset.
	func _draw() -> void:
		var c := size * 0.5
		var r := minf(size.x, size.y) * 0.5
		draw_circle(c, r, UI.ACCENT)
		draw_circle(c + Vector2(0, -r * 0.08), r * 0.42, Color("f3d2b5"))
		draw_arc(c + Vector2(0, -r * 0.08), r * 0.55, PI * 1.05, PI * 1.95, 24, Color("1b1d22"), r * 0.12, true)
		draw_rect(Rect2(c + Vector2(-r * 0.62, -r * 0.2), Vector2(r * 0.18, r * 0.36)), Color("1b1d22"))
		draw_rect(Rect2(c + Vector2(r * 0.44, -r * 0.2), Vector2(r * 0.18, r * 0.36)), Color("1b1d22"))
		draw_line(c + Vector2(r * 0.5, r * 0.15), c + Vector2(r * 0.12, r * 0.42), Color("1b1d22"), r * 0.07, true)
		draw_circle(c + Vector2(-r * 0.15, -r * 0.12), r * 0.05, Color("1b1d22"))
		draw_circle(c + Vector2(r * 0.15, -r * 0.12), r * 0.05, Color("1b1d22"))
		draw_arc(c + Vector2(0, r * 0.02), r * 0.14, 0.3, PI - 0.3, 12, Color("1b1d22"), r * 0.04, true)


class Controls extends Control:
	## Keys (or the touch areas) for driving.
	var touch := false

	func _ready() -> void:
		custom_minimum_size = Vector2(0, 140)

	func _key(p: Vector2, w: float, text: String, col := UI.TEXT) -> void:
		var r := Rect2(p, Vector2(w, 44))
		draw_style_box(UI.box(Color("2c343f"), 8, 0, Color(1, 1, 1, 0.25), 2), r)
		var f := UI.font("bc-800")
		var tw := f.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, 22).x
		draw_string(f, p + Vector2((w - tw) * 0.5, 30), text, HORIZONTAL_ALIGNMENT_LEFT, -1, 22, col)

	func _cap(p: Vector2, text: String, col: Color) -> void:
		draw_string(UI.font("bc-700"), p, text, HORIZONTAL_ALIGNMENT_LEFT, -1, 18, col)

	func _draw() -> void:
		if touch:
			var w := size.x
			var r := Rect2(Vector2(0, 6), Vector2(w, 138))
			draw_style_box(UI.box(Color("1b2028"), 14, 0, Color(1, 1, 1, 0.2), 2), r)
			var zones := [["<", 0.0, UI.TEXT], [">", 0.16, UI.TEXT], ["BRAKE", 0.68, UI.BAD], ["GAS", 0.84, UI.GOOD]]
			for z: Array in zones:
				var zr := Rect2(Vector2(w * float(z[1]) + 6, 70), Vector2(w * 0.16 - 12, 66))
				draw_style_box(UI.box(Color(z[2], 0.18), 10, 0, Color(z[2], 0.6), 2), zr)
				var f := UI.font("bc-800")
				var tw := f.get_string_size(str(z[0]), HORIZONTAL_ALIGNMENT_LEFT, -1, 24).x
				draw_string(f, zr.position + Vector2((zr.size.x - tw) * 0.5, 42), str(z[0]), HORIZONTAL_ALIGNMENT_LEFT, -1, 24, z[2])
			_cap(Vector2(14, 40), "Steer with your left thumb, gas and brake with your right.", UI.DIM)
			return
		# keyboard
		_key(Vector2(60, 0), 48, "W")
		_key(Vector2(8, 52), 48, "A")
		_key(Vector2(60, 52), 48, "S")
		_key(Vector2(112, 52), 48, "D")
		_cap(Vector2(4, 124), "or the arrow keys", UI.DIM)
		_cap(Vector2(172, 22), "GAS", UI.GOOD)
		_cap(Vector2(172, 82), "BRAKE  ·  STEER", UI.TEXT)
		var x := size.x * 0.5 + 20.0
		_key(Vector2(x, 52), 60, "ESC")
		_cap(Vector2(x + 72, 82), "pause", UI.TEXT)
		_cap(Vector2(x, 124), "A gamepad works too", UI.DIM)


class Tyres extends Control:
	## The three tyres with how fast they are and how long they last.
	func _ready() -> void:
		custom_minimum_size = Vector2(0, 176)

	func _draw() -> void:
		var w := size.x / 3.0
		var rows := [["S", "SOFT", 1.0, 0.35], ["M", "MEDIUM", 0.7, 0.6], ["H", "HARD", 0.4, 1.0]]
		var f := UI.font("bc-800")
		var f2 := UI.font("bc-700")
		for k in 3:
			var it: Array = rows[k]
			var col := Color(Data.TYRES[it[0]].col)
			var x0 := w * k + 6.0
			var c := Vector2(x0 + 36, 38)
			draw_circle(c, 34, Color("17181b"))
			draw_arc(c, 26, 0, TAU, 40, col, 7, true)
			draw_circle(c, 16, Color("8d939c"))
			draw_circle(c, 6, Color("2a2d33"))
			draw_string(f, Vector2(x0 + 82, 34), str(it[1]), HORIZONTAL_ALIGNMENT_LEFT, -1, 26, col)
			draw_string(f2, Vector2(x0 + 82, 58), ["Fast, short life", "In between", "Slow, long life"][k], HORIZONTAL_ALIGNMENT_LEFT, -1, 18, UI.TEXT)
			for b in 2:
				var y := 92.0 + b * 40.0
				draw_string(f2, Vector2(x0, y - 6), "SPEED" if b == 0 else "LASTS", HORIZONTAL_ALIGNMENT_LEFT, -1, 16, UI.DIM)
				var bw := w - 24.0
				var r := Rect2(Vector2(x0, y), Vector2(bw, 14))
				draw_rect(r, Color(1, 1, 1, 0.1))
				r.size.x = bw * float(it[2 + b])
				draw_rect(r, UI.GOOD if b == 1 else UI.ACCENT)


class Points extends Control:
	## Points for the first ten places.
	func _ready() -> void:
		custom_minimum_size = Vector2(0, 76)

	func _draw() -> void:
		var n := Data.POINTS.size()
		var w := size.x / float(n)
		var f := UI.font("bc-800")
		var f2 := UI.font("bc-600")
		for k in n:
			var pts: int = Data.POINTS[k]
			var h := 14.0 + 46.0 * float(pts) / 25.0
			var col := UI.GOLD if k == 0 else (UI.TEXT if k < 3 else UI.DIM)
			var r := Rect2(Vector2(w * k + 4, 60 - h), Vector2(w - 8, h))
			draw_rect(r, Color(col, 0.25))
			var s := str(pts)
			var tw := f.get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, 20).x
			draw_string(f, Vector2(w * k + (w - tw) * 0.5, 54), s, HORIZONTAL_ALIGNMENT_LEFT, -1, 20, col)
			var p := Data.ordinal(k + 1)
			var pw := f2.get_string_size(p, HORIZONTAL_ALIGNMENT_LEFT, -1, 16).x
			draw_string(f2, Vector2(w * k + (w - pw) * 0.5, 76), p, HORIZONTAL_ALIGNMENT_LEFT, -1, 16, UI.DIM)


class Parts extends Control:
	## The four parts you can upgrade.
	func _ready() -> void:
		custom_minimum_size = Vector2(0, 120)

	func _draw() -> void:
		var items := [["ENGINE", "Faster on the straights"], ["AERO", "Grip in fast corners"],
			["BRAKES", "Stop later before corners"], ["CHASSIS", "Slow corners, tyres last longer"]]
		var w := size.x * 0.5
		var f := UI.font("bc-800")
		var f2 := UI.font("bc-600")
		for k in 4:
			var p := Vector2(w * (k % 2), 60.0 * (k / 2))
			var r := Rect2(p + Vector2(0, 2), Vector2(w - 10, 54))
			draw_style_box(UI.box(Color("2c343f"), 10, 0), r)
			draw_string(f, p + Vector2(14, 26), str(items[k][0]), HORIZONTAL_ALIGNMENT_LEFT, -1, 22, UI.ACCENT)
			draw_string(f2, p + Vector2(14, 48), str(items[k][1]), HORIZONTAL_ALIGNMENT_LEFT, -1, 17, UI.TEXT)


class Ring extends Control:
	## A wheel with the closing ring, moving.
	var t := 0.0

	func _ready() -> void:
		custom_minimum_size = Vector2(0, 130)

	func _process(delta: float) -> void:
		t = fmod(t + delta, 1.6)
		queue_redraw()

	func _draw() -> void:
		var c := Vector2(size.x * 0.5, 64)
		draw_circle(c, 30, Color("17181b"))
		draw_circle(c, 17, Color("8d939c"))
		var target := 34.0
		var k := clampf(t / 1.1, 0.0, 1.0)
		var r := lerpf(target * 3.2, target, k)
		draw_arc(c, target, 0, TAU, 40, Color(1, 1, 1, 0.9), 3, true)
		if t < 1.25:
			draw_arc(c, r, 0, TAU, 48, UI.GOLD, 5, true)
		if t > 1.0 and t < 1.45:
			var f := UI.font("bc-800i")
			draw_string(f, c + Vector2(64, 10), "NOW!", HORIZONTAL_ALIGNMENT_LEFT, -1, 30, UI.GOOD)
