extends SceneTree
## Prints the hills of every track: height range, steepest slope, sharpest crest.
func _init() -> void:
	for k in TrackData.TRACKS.size():
		var t := Track.new()
		root.add_child(t)
		t.build(TrackData.TRACKS[k])
		var h0 := INF
		var h1 := -INF
		var smax := 0.0
		var cmin := 0.0
		var cmax := 0.0
		var at := 0.0
		for i in t.n:
			h0 = minf(h0, t.h[i])
			h1 = maxf(h1, t.h[i])
			smax = maxf(smax, absf(t.slope[i]))
			if t.vcurv[i] < cmin:
				cmin = t.vcurv[i]
				at = i * Track.STEP
			cmax = maxf(cmax, t.vcurv[i])
		print("%-18s rise %5.1f m  steepest %4.1f%%  crest %.5f at %d (60 m/s: %.0f%% lighter)  dip %.5f" % [t.info.name, h1 - h0, smax * 100.0, cmin, at, -cmin * 3600.0 / 9.81 * 100.0, cmax])
		t.free()
	quit()
