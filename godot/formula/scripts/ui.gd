class_name UI
## Look and feel: colours, fonts, panels, buttons, small widgets.

const BG := Color("101318")
const PANEL := Color("181d24")
const PANEL2 := Color("212831")
const LINE := Color("2d3540")
const TEXT := Color("f2f4f7")
const DIM := Color("95a0ae")
const ACCENT := Color("ff7a1a")
const GOOD := Color("3ccf6e")
const BAD := Color("ff5a4f")
const GOLD := Color("ffcf3f")
const BLUE := Color("4da3ff")

static var _fonts := {}


static func font(n: String) -> Font:
	if _fonts.has(n):
		return _fonts[n]
	var f: FontFile = load("res://fonts/%s.woff2" % n)
	var ext: FontFile = load("res://fonts/%s-ext.woff2" % n)
	if ext:
		f.fallbacks = [ext]
	_fonts[n] = f
	return f


static func label(text: String, size := 22, col := TEXT, f := "bc-700") -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_override("font", font(f))
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", col)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return l


static func body(text: String, size := 19, col := DIM) -> Label:
	var l := label(text, size, col, "b-500")
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	return l


static func box(bg := PANEL, radius := 12, pad := 14, border := Color(0, 0, 0, 0), bw := 0) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg
	sb.set_corner_radius_all(radius)
	sb.content_margin_left = pad
	sb.content_margin_right = pad
	sb.content_margin_top = pad * 0.8
	sb.content_margin_bottom = pad * 0.8
	if bw > 0:
		sb.border_color = border
		sb.set_border_width_all(bw)
	return sb


static func panel(bg := PANEL, radius := 12, pad := 14) -> PanelContainer:
	var p := PanelContainer.new()
	p.add_theme_stylebox_override("panel", box(bg, radius, pad))
	return p


static func button(text: String, kind := "primary", size := 24) -> Button:
	var b := Button.new()
	b.text = text
	b.focus_mode = Control.FOCUS_NONE
	b.add_theme_font_override("font", font("bc-800"))
	b.add_theme_font_size_override("font_size", size)
	var bg := ACCENT
	var fg := Color("1a1208")
	var border := Color(0, 0, 0, 0)
	match kind:
		"ghost":
			bg = Color(1, 1, 1, 0.06)
			fg = TEXT
			border = Color(1, 1, 1, 0.16)
		"dark":
			bg = PANEL2
			fg = TEXT
		"good":
			bg = GOOD
			fg = Color("0b1a10")
		"blue":
			bg = BLUE
			fg = Color("08121f")
	for st in ["normal", "hover", "pressed", "disabled", "focus"]:
		var sb := box(bg, 10, 16, border, 2 if kind == "ghost" else 0)
		sb.content_margin_top = 9
		sb.content_margin_bottom = 9
		if st == "hover":
			sb.bg_color = bg.lightened(0.1)
		elif st == "pressed":
			sb.bg_color = bg.darkened(0.15)
		elif st == "disabled":
			sb.bg_color = Color(bg, 0.35)
		b.add_theme_stylebox_override(st, sb)
	for c in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color"]:
		b.add_theme_color_override(c, fg)
	b.add_theme_color_override("font_disabled_color", Color(fg, 0.45))
	return b


static func vbox(sep := 10) -> VBoxContainer:
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", sep)
	return v


static func hbox(sep := 10) -> HBoxContainer:
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", sep)
	return h


static func grow(c: Control) -> Control:
	c.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	return c


static func spacer(w := 0.0, h := 0.0) -> Control:
	var c := Control.new()
	c.custom_minimum_size = Vector2(w, h)
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return c


static func fill() -> Control:
	var c := Control.new()
	c.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	c.size_flags_vertical = Control.SIZE_EXPAND_FILL
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return c


static func swatch(col: Color, w := 10.0, h := 26.0) -> ColorRect:
	var r := ColorRect.new()
	r.color = col
	r.custom_minimum_size = Vector2(w, h)
	r.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return r


## A level bar: value out of max, with optional markers (league average etc).
class Meter extends Control:
	var value := 0.0
	var maxv := 1.0
	var col := ACCENT
	var marks: Array = []   # [value, colour]

	func _init(v := 0.0, m := 1.0, c := ACCENT) -> void:
		value = v
		maxv = m
		col = c
		custom_minimum_size = Vector2(120, 14)
		mouse_filter = Control.MOUSE_FILTER_IGNORE

	func _draw() -> void:
		var r := Rect2(Vector2(0, size.y * 0.5 - 5), Vector2(size.x, 10))
		draw_rect(r, Color(1, 1, 1, 0.08))
		draw_rect(Rect2(r.position, Vector2(r.size.x * clampf(value / maxv, 0.0, 1.0), r.size.y)), col)
		for m in marks:
			var x: float = size.x * clampf(float(m[0]) / maxv, 0.0, 1.0)
			draw_rect(Rect2(Vector2(x - 1.5, r.position.y - 4), Vector2(3, r.size.y + 8)), m[1])


## Draws a circuit outline (for briefings and the HQ).
class TrackPic extends Control:
	var pts := PackedVector2Array()
	var col := TEXT
	var start_col := ACCENT
	var width := 5.0

	func set_track(data: Dictionary) -> void:
		var t := Track.new()
		t.info = data
		t._centreline(data.ctrl, float(data.start))
		pts = t.pts.duplicate()
		t.free()
		queue_redraw()

	func _draw() -> void:
		if pts.size() < 3:
			return
		var mn := pts[0]
		var mx := pts[0]
		for p in pts:
			mn = mn.min(p)
			mx = mx.max(p)
		var sz := mx - mn
		var pad := 14.0
		var k := minf((size.x - pad * 2) / maxf(sz.x, 1.0), (size.y - pad * 2) / maxf(sz.y, 1.0))
		var off := (size - sz * k) * 0.5 - mn * k
		var poly := PackedVector2Array()
		for i in range(0, pts.size(), 3):
			poly.append(pts[i] * k + off)
		poly.append(poly[0])
		draw_polyline(poly, Color(0, 0, 0, 0.35), width + 4.0, true)
		draw_polyline(poly, col, width, true)
		var a := pts[0] * k + off
		draw_circle(a, width * 1.4, start_col)
