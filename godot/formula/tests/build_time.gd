extends SceneTree
## How long each circuit takes to build (geometry + drawing).

func _init() -> void:
	for k in TrackData.TRACKS.size():
		var t0 := Time.get_ticks_usec()
		var t := Track.new()
		root.add_child(t)
		t.build(TrackData.TRACKS[k])
		var t1 := Time.get_ticks_usec()
		for c in t.get_children():
			if c is Node2D and c.has_method("_draw"):
				c._draw()
		var t2 := Time.get_ticks_usec()
		print("%-18s n=%d build %.0f ms, scenery draw %.0f ms" % [t.info.name, t.n, (t1 - t0) / 1000.0, (t2 - t1) / 1000.0])
		t.free()
	quit()
