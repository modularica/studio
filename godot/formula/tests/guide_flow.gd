extends SceneTree
## Plays a whole guided first season through main.gd (bot drives, every
## engineer card is closed at once) and prints what opened when, which cards
## came up and how each weekend went. Headless, no 3D.
##   godot --headless --path . --script res://tests/guide_flow.gd

var m: Node
var shown: Array = []


func _init() -> void:
	m = load("res://main.tscn").instantiate()
	root.add_child(m)
	call_deferred("run")


func close_cards() -> void:
	for c in root.find_children("*", "Control", true, false):
		if c is Guide.Card and not c._done:
			shown.append(c.key)
			c._close("ok")


func frames(n: int) -> void:
	for k in n:
		await process_frame
		close_cards()


func run() -> void:
	await frames(3)
	m.test_bot = true
	m.new_career()
	m.start_choice(true)
	m.team_chosen("Test Racing", "f08a24")
	await frames(2)
	print("start: tabs open %s, mate %s, sponsors %d" % [str(m.career.unlocked.keys()), m.career.mate.get("name", "-"), m.career.sponsors.size()])
	for r in m.career.rounds():
		shown = []
		m.start_weekend()
		await frames(2)
		var c: Career = m.career
		var how := ""
		if c.has("quali"):
			m.skip_quali()
			how = "quali skipped"
		else:
			m.race_from_back()
			how = "from the back"
		await frames(1)
		if m.state != "race":
			if c.has("tyres"):
				m.show_strategy()
				await frames(2)
			m.start_race()
		await frames(2)
		var race: Race = m.race
		race.bot = true
		race.player.ai.pace = 0.98
		var laps := race.laps
		var stops := race.stops
		var steps := 0
		while not race.ended_sent and steps < 60 * 60 * 15:
			race.step(Race.DT)
			steps += 1
			if steps % 30 == 0:
				for e in race.events:
					m._event(e)
				race.events.clear()
				close_cards()
				if race.paused:
					race.paused = false
		await frames(4)
		var rep: Dictionary = c.last_report
		print("race %d (%s, %d laps, stops %s): P%d, teammate P%d, net %s, my stops %d | cards %s" % [r + 1, how, laps, str(stops), int(rep.get("pos", 0)), int(rep.get("mate_pos", 0)), Data.money(float(rep.get("net", 0))), race.player.stops if is_instance_valid(race) else -1, str(shown)])
		shown = []
		m.after_results()
		await frames(3)
		print("   HQ: open %s | cards %s" % [str(c.unlocked.keys()), str(shown)])
	print("stage %s, seen %d cards" % [m.career.stage, m.career.seen.size()])
	quit()
