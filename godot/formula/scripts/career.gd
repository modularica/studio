class_name Career
extends RefCounted
## Your team's career: league, season, money, car parts, pit crew,
## teammate, sponsors, the seven rival teams and the standings. Saved as one
## JSON-friendly dictionary (`to_dict` / `from_dict`).

const VERSION := 1

var team_name := "Uzi Racing"
var team_col := "f08a24"
var team_col2 := "ffffff"
var league := 0
var season := 1
var round := 0
var money := 0
var parts := {"engine": 2, "aero": 2, "brakes": 2, "chassis": 2}
var crew := 1
var mate := {}
var sponsors: Array = []
var rivals: Array = []
var drivers_pts := {}
var teams_pts := {}
var results: Array = []
var history: Array = []
var last_report := {}
var market: Array = []
var offers: Array = []
var stage := "hq"
var wins := 0
var podiums := 0
var races := 0
var titles := 0
var seed := 1
var guided := false     # first season opens the game one part at a time
var unlocked := {}      # guided: parts of the game that are open ("car", "quali", ...)
var seen := {}          # guide cards already shown
var plan := {}          # strategy for the next race (set on the strategy screen)
var quali := {}         # grid for the next race: driver id -> position
var _rng := RandomNumberGenerator.new()
var _used_names := {}


# --- new game -----------------------------------------------------------------

## When each part of the game opens in a guided first season (races done).
const UNLOCK := {"car": 1, "quali": 1, "sponsors": 2, "tyres": 2, "crew": 3, "drivers": 4}


func new_game(name: String, col: String, guide := false) -> void:
	seed = randi()
	_rng.seed = seed
	team_name = name
	team_col = col
	team_col2 = "ffffff" if Color(col).get_luminance() < 0.6 else "1b1d22"
	league = 0
	season = 1
	round = 0
	money = Data.START_MONEY
	parts = {"engine": 2, "aero": 2, "brakes": 2, "chassis": 2}
	crew = 1
	rivals = _make_rivals(0)
	_reset_standings()
	market = driver_offers()
	offers = [sponsor_offers(0), sponsor_offers(1)]
	sponsors = []
	mate = {}
	stage = "pick_mate"
	guided = guide
	unlocked = {}
	seen = {}
	if guided:
		# the engineer signs a steady teammate and two sponsors with easy goals
		sign_mate(market[1])
		var a: Dictionary = offers[0][0].duplicate()
		var b: Dictionary = offers[1][0].duplicate()
		a.met = 0
		b.met = 0
		sponsors = [a, b]
		stage = "hq"


## Is this part of the game open? (Always, unless in a guided first season.)
func has(f: String) -> bool:
	return not guided or season > 1 or unlocked.has(f)


## Opens what is due; returns the parts that opened just now.
func refresh_unlocks() -> Array:
	var out: Array = []
	if not guided:
		return out
	for f: String in UNLOCK:
		if not unlocked.has(f) and (season > 1 or races >= int(UNLOCK[f])):
			unlocked[f] = true
			out.append(f)
	return out


func lg() -> Dictionary:
	return Data.LEAGUES[league]


func rounds() -> int:
	return lg().calendar.size()


func track_index(r := -1) -> int:
	if r < 0:
		r = round
	var cal: Array = lg().calendar
	return cal[r % cal.size()]


func _reset_standings() -> void:
	drivers_pts = {"you": 0}
	teams_pts = {"you": 0}
	if not mate.is_empty():
		drivers_pts[mate.id] = 0
	for k in rivals.size():
		teams_pts["r%d" % k] = 0
		for d in rivals[k].drivers:
			drivers_pts[d.id] = 0
	results = []


# --- people -------------------------------------------------------------------

func _name() -> Dictionary:
	for tries in 60:
		var f: String = Data.FIRST[_rng.randi() % Data.FIRST.size()]
		var l: String = Data.LAST[_rng.randi() % Data.LAST.size()]
		var full := "%s %s" % [f, l]
		if not _used_names.has(full):
			_used_names[full] = true
			return {"name": full, "code": l.substr(0, 3).to_upper()}
	return {"name": "Alex Doe", "code": "DOE"}


## A driver for this league; q 0..1 is how good.
func make_driver(lv: int, q: float) -> Dictionary:
	var nm := _name()
	var pr: Array = Data.LEAGUES[lv].pace
	var pace := clampf(lerpf(float(pr[0]), float(pr[1]), q) + _rng.randf_range(-2.0, 2.0), 40.0, 99.0)
	var age := _rng.randi_range(18, 33)
	var pot := 0
	if age < 22:
		pot = _rng.randi_range(3, 6)
	elif age < 26:
		pot = _rng.randi_range(1, 3)
	var cons := clampf(_rng.randf_range(58.0, 90.0) + (age - 24) * 0.8, 45.0, 97.0)
	var mult: float = Data.LEAGUES[lv].mult
	var salary := int(round((9000.0 + pow(maxf(pace - 45.0, 0.0), 1.7) * 140.0) * mult / 1000.0)) * 1000
	return {"id": "d%d" % _rng.randi(), "name": nm.name, "code": nm.code, "age": age, "pace": int(pace),
		"cons": int(cons), "pot": pot, "salary": salary,
		"helmet": Color.from_hsv(_rng.randf(), 0.6, 0.95).to_html(false)}


func driver_offers() -> Array:
	var out: Array = []
	var rookie := make_driver(league, 0.15)
	rookie.age = _rng.randi_range(17, 19)
	rookie.pot = _rng.randi_range(5, 8)
	rookie.salary = int(rookie.salary * 0.6 / 1000.0) * 1000
	rookie["tag"] = "Young, cheap, still learning"
	out.append(rookie)
	var steady := make_driver(league, 0.45)
	steady.cons = maxi(steady.cons, 84)
	steady.age = maxi(steady.age, 27)
	steady.pot = 0
	steady["tag"] = "Steady, rarely makes mistakes"
	out.append(steady)
	var star := make_driver(league, 0.85)
	star.salary = int(star.salary * 1.5 / 1000.0) * 1000
	star["tag"] = "Fast, and knows it"
	out.append(star)
	return out


func _make_rivals(lv: int) -> Array:
	var out: Array = []
	var lr: Array = Data.LEAGUES[lv].ai_lvl
	var cr: Array = Data.LEAGUES[lv].crew
	var order: Array = range(7)
	order.shuffle()
	for k in 7:
		var tpl: Dictionary = Data.RIVALS[lv][k]
		var strength := 1.0 - float(order[k]) / 6.0
		var base := lerpf(float(lr[0]), float(lr[1]), strength)
		var p := {}
		for part in Data.PART_ORDER:
			p[part] = clampf(base + _rng.randf_range(-1.2, 1.2), 1.0, 20.0)
		var drivers: Array = []
		for j in 2:
			drivers.append(make_driver(lv, clampf(strength * 0.8 + _rng.randf_range(0.0, 0.3), 0.0, 1.0)))
		out.append({"name": tpl.name, "c": tpl.c, "c2": tpl.c2, "parts": p,
			"crew": clampi(int(round(lerpf(float(cr[0]), float(cr[1]), strength))), 1, 5), "drivers": drivers})
	return out


# --- sponsors -----------------------------------------------------------------

func sponsor_offers(slot: int) -> Array:
	var out: Array = []
	var names: Array = Data.SPONSORS.duplicate()
	names.shuffle()
	var types: Array = Data.GOALS.keys()
	types.shuffle()
	var mult: float = lg().mult
	var base := (130000.0 if slot == 0 else 55000.0) * mult
	for k in 3:
		var t: String = types[k % types.size()]
		var g: Dictionary = Data.GOALS[t]
		var hard_list: Array = g.hard
		var h: Array = hard_list[mini(k, hard_list.size() - 1)]
		var val = h[0]
		var hard: float = h[1]
		var text: String = g.text if t == "mate" else g.text % val
		var pay := int(round(base * (1.25 - 0.25 * hard) * _rng.randf_range(0.9, 1.1) / 1000.0)) * 1000
		var bonus := int(round(base * 0.75 * hard * _rng.randf_range(0.9, 1.15) / 1000.0)) * 1000
		var ni: int = Data.SPONSORS.find(names[k])
		out.append({"name": names[k], "col": Data.SPONSOR_COLORS[ni % Data.SPONSOR_COLORS.size()],
			"type": t, "val": val, "text": text, "pay": pay, "bonus": bonus, "met": 0})
	return out


func goal_met(sp: Dictionary, me: Dictionary, mate_row: Dictionary, grid: int, stop: float) -> bool:
	match sp.type:
		"top":
			return me.pos <= int(sp.val)
		"quali":
			return grid <= int(sp.val)
		"gain":
			return grid - int(me.pos) >= int(sp.val)
		"both":
			return me.pos <= int(sp.val) and not mate_row.is_empty() and mate_row.pos <= int(sp.val)
		"mate":
			return mate_row.is_empty() or me.pos < mate_row.pos
		"pit":
			return stop > 0.0 and stop < float(sp.val)
	return false


# --- upgrades -----------------------------------------------------------------

func upgrade_cost(part: String) -> int:
	return Data.part_cost(int(parts[part]))


func can_upgrade(part: String) -> bool:
	return int(parts[part]) < Data.MAX_LEVEL and money >= upgrade_cost(part)


func upgrade(part: String) -> bool:
	if not can_upgrade(part):
		return false
	money -= upgrade_cost(part)
	parts[part] = int(parts[part]) + 1
	return true


func train_cost() -> int:
	return Data.CREW.train[crew - 1] if crew < 5 else 0


func train() -> bool:
	if crew >= 5 or money < train_cost():
		return false
	money -= train_cost()
	crew += 1
	return true


func league_avg(part: String) -> float:
	var t := 0.0
	for r in rivals:
		t += float(r.parts[part])
	return t / maxf(float(rivals.size()), 1.0)


func league_best(part: String) -> float:
	var b := 0.0
	for r in rivals:
		b = maxf(b, float(r.parts[part]))
	return b


func sign_mate(d: Dictionary, release := false) -> bool:
	var fee := 0
	if release and not mate.is_empty():
		fee = int(mate.salary) * 2
	if money < fee:
		return false
	money -= fee
	var old_pts := 0
	if not mate.is_empty() and drivers_pts.has(mate.id):
		old_pts = drivers_pts[mate.id]
	mate = d.duplicate()
	if not drivers_pts.has(mate.id):
		drivers_pts[mate.id] = 0
	market = []
	return true


# --- race weekend -------------------------------------------------------------

func pace_of(d: Dictionary) -> float:
	return 0.885 + 0.11 * float(d.pace) / 100.0


func entries() -> Array:
	## Everyone on the grid. Team slot = pit box: you are box 0.
	var out: Array = []
	var me_p := Data.car_params(parts)
	var c1 := Color(team_col)
	var c2 := Color(team_col2)
	out.append({"team": 0, "id": "you", "name": "You", "code": "YOU", "col": c1, "col2": c2,
		"helmet": Color("ffffff"), "team_name": team_name, "params": me_p, "pace": 0.95, "cons": 0.9,
		"is_player": true, "crew": crew})
	out.append({"team": 0, "id": mate.id, "name": mate.name, "code": mate.code, "col": c1, "col2": c2,
		"helmet": Color(mate.helmet), "team_name": team_name, "params": me_p, "pace": pace_of(mate),
		"cons": float(mate.cons) / 100.0, "is_mate": true, "crew": crew})
	for k in rivals.size():
		var r: Dictionary = rivals[k]
		var rp := Data.car_params(r.parts)
		for d in r.drivers:
			out.append({"team": k + 1, "id": d.id, "name": d.name, "code": d.code, "col": Color(r.c),
				"col2": Color(r.c2), "helmet": Color(d.helmet), "team_name": r.name, "params": rp,
				"pace": pace_of(d), "cons": float(d.cons) / 100.0, "crew": r.crew})
	return out


## Tyre plan for a car that is not yours: start tyre, lap to stop, next tyre.
func ai_plan(laps: int, rng: RandomNumberGenerator) -> Dictionary:
	var opts := [["M", "H"], ["S", "H"], ["M", "H"], ["H", "M"], ["S", "M"]]
	var o: Array = opts[rng.randi() % opts.size()]
	var life := {"S": 0.33, "M": 0.56, "H": 0.95}
	var stop := clampi(int(round(float(laps) * float(life[o[0]]) * rng.randf_range(0.8, 1.05))), 1, laps - 1)
	return {"tyre": o[0], "lap": stop, "next": o[1]}


func team_key(slot: int) -> String:
	return "you" if slot == 0 else "r%d" % (slot - 1)


## Points, money, sponsor goals. Returns the report shown after the race.
func apply_race(res: Dictionary) -> Dictionary:
	var rows: Array = res.rows
	var me := {}
	var mate_row := {}
	for row in rows:
		var pts := 0
		if row.pos <= Data.POINTS.size():
			pts = Data.POINTS[row.pos - 1]
		row["points"] = pts
		drivers_pts[row.id] = int(drivers_pts.get(row.id, 0)) + pts
		var tk := team_key(row.team)
		teams_pts[tk] = int(teams_pts.get(tk, 0)) + pts
		if row.is_player:
			me = row
		elif row.is_mate:
			mate_row = row
	var mult: float = lg().mult
	var prize := 0
	for row in [me, mate_row]:
		if row.is_empty():
			continue
		prize += int(Data.PRIZE[mini(row.pos - 1, Data.PRIZE.size() - 1)] * mult)
	var report := {"prize": prize, "lines": [], "goals": []}
	var income := prize
	var grid := int(me.get("grid", 16))
	var stop: float = me.get("stop_time", 0.0) if int(me.get("stops", 0)) > 0 else 0.0
	for sp in sponsors:
		income += int(sp.pay)
		report.lines.append([sp.name, int(sp.pay)])
		var ok := goal_met(sp, me, mate_row, grid, stop)
		if ok:
			income += int(sp.bonus)
			sp.met = int(sp.get("met", 0)) + 1
		report.goals.append({"name": sp.name, "text": sp.text, "ok": ok, "bonus": int(sp.bonus)})
	var salary := int(mate.get("salary", 0))
	var upkeep := int(Data.CREW.upkeep[crew - 1])
	var running := int(Data.RUNNING_COST * mult)
	var net := income - salary - upkeep - running
	money += net
	report["income"] = income
	report["salary"] = salary
	report["upkeep"] = upkeep
	report["running"] = running
	report["net"] = net
	report["pos"] = me.get("pos", 0)
	report["mate_pos"] = mate_row.get("pos", 0)
	report["points"] = me.get("points", 0) + mate_row.get("points", 0)
	races += 1
	if me.get("pos", 99) == 1:
		wins += 1
	if me.get("pos", 99) <= 3:
		podiums += 1
	results.append({"track": track_index(), "grid": grid, "pos": me.get("pos", 0),
		"mate_pos": mate_row.get("pos", 0), "points": report.points, "net": net})
	last_report = report
	_develop_rivals(1.0)
	round += 1
	plan = {}
	quali = {}
	if round >= rounds():
		stage = "season_end"
	return report


func _develop_rivals(scale: float) -> void:
	var lr: Array = lg().ai_lvl
	for r in rivals:
		for part in Data.PART_ORDER:
			if _rng.randf() < 0.45:
				r.parts[part] = minf(float(r.parts[part]) + _rng.randf_range(0.15, 0.5) * scale, float(lr[1]) + 3.0)


# --- standings and seasons ----------------------------------------------------

func team_table() -> Array:
	var rows: Array = []
	rows.append({"key": "you", "name": team_name, "col": team_col, "pts": int(teams_pts.get("you", 0)), "you": true})
	for k in rivals.size():
		rows.append({"key": "r%d" % k, "name": rivals[k].name, "col": rivals[k].c, "pts": int(teams_pts.get("r%d" % k, 0)), "you": false})
	rows.sort_custom(func(a, b): return a.pts > b.pts or (a.pts == b.pts and a.you))
	return rows


func driver_table() -> Array:
	var rows: Array = []
	rows.append({"id": "you", "name": "You", "team": team_name, "col": team_col, "pts": int(drivers_pts.get("you", 0)), "you": true})
	if not mate.is_empty():
		rows.append({"id": mate.id, "name": mate.name, "team": team_name, "col": team_col, "pts": int(drivers_pts.get(mate.id, 0)), "you": false, "mate": true})
	for r in rivals:
		for d in r.drivers:
			rows.append({"id": d.id, "name": d.name, "team": r.name, "col": r.c, "pts": int(drivers_pts.get(d.id, 0)), "you": false})
	rows.sort_custom(func(a, b): return a.pts > b.pts)
	return rows


func team_position() -> int:
	var t := team_table()
	for k in t.size():
		if t[k].you:
			return k + 1
	return 8


func season_summary() -> Dictionary:
	var pos := team_position()
	var promote: int = lg().promote
	var up := league < Data.LEAGUES.size() - 1 and pos <= promote
	var prize := int(Data.SEASON_PRIZE[pos - 1] * float(lg().mult))
	var champion := league == Data.LEAGUES.size() - 1 and pos == 1
	var dpos := 0
	var dt := driver_table()
	for k in dt.size():
		if dt[k].you:
			dpos = k + 1
	return {"pos": pos, "up": up, "prize": prize, "champion": champion, "driver_pos": dpos,
		"league": lg().name, "next_league": Data.LEAGUES[league + 1].name if up else lg().name}


func next_season() -> Dictionary:
	var sm := season_summary()
	money += int(sm.prize)
	history.append({"season": season, "league": lg().name, "pos": sm.pos, "driver_pos": sm.driver_pos,
		"points": int(teams_pts.get("you", 0))})
	if sm.champion:
		titles += 1
	season += 1
	round = 0
	if sm.up:
		league += 1
		rivals = _make_rivals(league)
	else:
		_develop_rivals(2.0)
		for r in rivals:
			for d in r.drivers:
				_age_driver(d)
	if not mate.is_empty():
		_age_driver(mate)
		var mult: float = lg().mult
		mate.salary = int(round((9000.0 + pow(maxf(float(mate.pace) - 45.0, 0.0), 1.7) * 140.0) * mult / 1000.0)) * 1000
	_reset_standings()
	market = driver_offers()
	offers = [sponsor_offers(0), sponsor_offers(1)]
	sponsors = []
	stage = "pick_mate"
	return sm


func _age_driver(d: Dictionary) -> void:
	d.age = int(d.age) + 1
	d.pace = clampi(int(d.pace) + int(d.get("pot", 0)) + _rng.randi_range(-1, 1), 40, 99)
	d.pot = maxi(int(d.get("pot", 0)) - 1, 0)


# --- save ---------------------------------------------------------------------

func to_dict() -> Dictionary:
	return {"v": VERSION, "team_name": team_name, "team_col": team_col, "team_col2": team_col2,
		"league": league, "season": season, "round": round, "money": money, "parts": parts,
		"crew": crew, "mate": mate, "sponsors": sponsors, "rivals": rivals, "drivers_pts": drivers_pts,
		"teams_pts": teams_pts, "results": results, "history": history, "last_report": last_report,
		"market": market, "offers": offers, "stage": stage, "wins": wins, "podiums": podiums,
		"races": races, "titles": titles, "seed": seed, "used_names": _used_names.keys(),
		"guided": guided, "unlocked": unlocked, "seen": seen}


func from_dict(d: Dictionary) -> bool:
	if int(d.get("v", 0)) != VERSION:
		return false
	team_name = d.team_name
	team_col = d.team_col
	team_col2 = d.team_col2
	league = int(d.league)
	season = int(d.season)
	round = int(d.round)
	money = int(d.money)
	parts = {}
	for k in d.parts:
		parts[k] = int(d.parts[k])
	crew = int(d.crew)
	mate = d.mate
	sponsors = d.sponsors
	rivals = d.rivals
	drivers_pts = d.drivers_pts
	teams_pts = d.teams_pts
	results = d.results
	history = d.history
	last_report = d.last_report
	market = d.market
	offers = d.offers
	stage = d.stage
	wins = int(d.wins)
	podiums = int(d.podiums)
	races = int(d.races)
	titles = int(d.titles)
	seed = int(d.seed)
	_rng.seed = seed + races * 7919 + season * 104729
	_used_names = {}
	for nm in d.get("used_names", []):
		_used_names[nm] = true
	# careers from before the guide: everything open
	guided = bool(d.get("guided", false))
	unlocked = d.get("unlocked", {})
	seen = d.get("seen", {})
	return true
