extends SceneTree
## Lighting calibration: a mid-grey floor and a tall box, lit by the sun and
## ambient light, prints how bright the lit floor and the box's shadow come
## out (x1.00 = the colour as painted). The Compatibility renderer brings the
## ambient light in twice when the sun casts shadows, so TrackView sets the
## energies from these numbers.
##   SH=1 xvfb-run -a godot --rendering-driver opengl3 --path . --script res://tests/light_test.gd

var frames := 0
var env: Environment
var sun: DirectionalLight3D
var cases := [[0.3, 0.45, 0.6], [0.25, 0.45, 0.7], [0.35, 0.4, 0.65], [0.3, 0.4, 1.0], [0.4, 0.4, 0.6]]
var ci := 0

func _init() -> void:
	var root3 := Node3D.new()
	root.add_child(root3)
	env = Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color("5d9b46")
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.8, 0.86, 1.0)
	env.tonemap_mode = Environment.TONE_MAPPER_LINEAR
	var we := WorldEnvironment.new()
	we.environment = env
	root3.add_child(we)
	sun = DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-56, -38, 0)
	sun.shadow_enabled = OS.get_environment("SH") == "1"
	root3.add_child(sun)
	var mb := MB.new()
	mb.quad(Vector3(-50, 0, -50), Vector3(50, 0, -50), Vector3(50, 0, 50), Vector3(-50, 0, 50), Vector3.UP, Color(0.5, 0.5, 0.5))
	var m := StandardMaterial3D.new()
	m.vertex_color_use_as_albedo = true
	m.vertex_color_is_srgb = true
	m.roughness = 1.0
	m.metallic_specular = 0.0
	root3.add_child(mb.instance(m))
	var occ := MB.new()
	occ.box(Vector3(-3, 0, -3), Vector3(3, 40, 3), Color(0.5, 0.5, 0.5))
	var oi := occ.instance(m, true)
	oi.position = Vector3(12, 0, -14)
	root3.add_child(oi)
	var cam := Camera3D.new()
	cam.position = Vector3(0, 16, 12)
	cam.rotation_degrees = Vector3(-54, 0, 0)
	root3.add_child(cam)
	cam.current = true
	_apply()

func _apply() -> void:
	sun.light_energy = cases[ci][0]
	sun.shadow_opacity = cases[ci][2]
	env.ambient_light_energy = cases[ci][1]

func _process(_d: float) -> bool:
	frames += 1
	if frames % 10 == 0:
		var img := root.get_viewport().get_texture().get_image()
		var lit := img.get_pixel(300, 300).srgb_to_linear().r / 0.2140
		var shd := img.get_pixel(505, 40).srgb_to_linear().r / 0.2140
		print("sun %.2f amb %.2f op %.2f -> lit x%.2f  shadow x%.2f" % [cases[ci][0], cases[ci][1], cases[ci][2], lit, shd])
		ci += 1
		if ci >= cases.size():
			quit()
			return false
		_apply()
	return false
