extends SceneTree
## How long each circuit takes to build: the track (geometry, hills, racing
## line) and its 3D world (terrain, surfaces, buildings, trees).

func _init() -> void:
	for k in TrackData.TRACKS.size():
		var t0 := Time.get_ticks_usec()
		var t := Track.new()
		root.add_child(t)
		t.build(TrackData.TRACKS[k])
		var t1 := Time.get_ticks_usec()
		var v := TrackView.new()
		root.add_child(v)
		v.build(t, {"shadows": true, "yaw": 0.0})
		var t2 := Time.get_ticks_usec()
		print("%-18s n=%d track %.0f ms, 3D world %.0f ms, %d nodes" % [t.info.name, t.n, (t1 - t0) / 1000.0, (t2 - t1) / 1000.0, v.get_child_count()])
		v.free()
		t.free()
	quit()
