class_name Data
## Static game data: leagues, rival teams, names, sponsors, car parts, tyres,
## pit crew. Money is in dollars; the UI shows it as $1.2M / $340K.

const POINTS := [25, 18, 15, 12, 10, 8, 6, 4, 2, 1]

# Prize money per finishing position (both cars), before the league multiplier.
const PRIZE := [150000, 120000, 100000, 85000, 72000, 62000, 54000, 47000, 41000, 36000,
	32000, 28000, 25000, 22000, 20000, 18000]
# End-of-season prize by team position, before the league multiplier.
const SEASON_PRIZE := [1500000, 1100000, 800000, 600000, 450000, 350000, 280000, 220000]

const LEAGUES := [
	{"id": "junior", "name": "Junior Cup", "laps": 5, "mult": 1.0, "ai_lvl": [3.0, 7.0],
		"pace": [56, 72], "crew": [1, 2], "promote": 2, "calendar": [0, 4, 1, 5, 6]},
	{"id": "gp", "name": "Grand Prix Series", "laps": 6, "mult": 2.4, "ai_lvl": [8.0, 13.0],
		"pace": [68, 84], "crew": [2, 4], "promote": 2, "calendar": [2, 0, 3, 4, 1, 6]},
	{"id": "world", "name": "World Championship", "laps": 7, "mult": 5.5, "ai_lvl": [13.0, 19.0],
		"pace": [80, 95], "crew": [3, 5], "promote": 0, "calendar": [0, 2, 3, 1, 4, 5, 6]},
]

const RIVALS := [
	[
		{"name": "Vortex Juniors", "c": "7b4cc2", "c2": "f2f2f2"},
		{"name": "Kestrel Motorsport", "c": "1fa59a", "c2": "0f3b3a"},
		{"name": "Saffron Racing", "c": "f29a1d", "c2": "3a2310"},
		{"name": "Ironbridge", "c": "8a94a1", "c2": "1c1f24"},
		{"name": "Nordlys", "c": "2fb7e8", "c2": "0e2a44"},
		{"name": "Atlas Racing", "c": "d93a3a", "c2": "f5e9da"},
		{"name": "Monte Verde", "c": "3c9a4a", "c2": "f2d24b"},
	],
	[
		{"name": "Halcyon GP", "c": "3f6fe0", "c2": "ffd23f"},
		{"name": "Brightwater", "c": "13b5c8", "c2": "ffffff"},
		{"name": "Corsa Nova", "c": "e8433a", "c2": "ffffff"},
		{"name": "Titan Works", "c": "4a4f57", "c2": "f28c28"},
		{"name": "Aurora Racing", "c": "b84fd6", "c2": "2b1838"},
		{"name": "Blackpine", "c": "2b3a30", "c2": "9fdc59"},
		{"name": "Meridian", "c": "e8c23a", "c2": "1e2a4a"},
	],
	[
		{"name": "Valkyr", "c": "1d2b5e", "c2": "e24a3b"},
		{"name": "Leone Corse", "c": "c41e3a", "c2": "ffffff"},
		{"name": "Apex Dynamics", "c": "00a19c", "c2": "0b1f2a"},
		{"name": "Silverline", "c": "c0c6cc", "c2": "111418"},
		{"name": "Redwood", "c": "8a2b1f", "c2": "e7c79a"},
		{"name": "Orion", "c": "ff7a1a", "c2": "1a2540"},
		{"name": "Kaiser", "c": "2a7de1", "c2": "ffffff"},
	],
]

const TEAM_COLORS := ["f08a24", "e63946", "2a9d8f", "3a86ff", "8338ec", "ffbe0b", "06d6a0", "f15bb5", "2b2d42"]
const TEAM_NAMES := ["Uzi Racing", "Garage 41", "Backyard GP", "Night Owl Racing", "Blue Comet",
	"Paper Plane Motorsport", "Little Lion Racing", "Second Gear", "Rocket Koi", "Tulip Racing",
	"Marmaray Express", "Late Brakers", "Red Kite Racing", "Lucky Lap", "Bosphorus Blue"]

const FIRST := ["Mateo", "Luca", "Kenji", "Jonas", "Elias", "Amara", "Theo", "Rafael", "Noah", "Sofia",
	"Leo", "Mila", "Hugo", "Yuki", "Omar", "Ivan", "Nina", "Oscar", "Zara", "Felix", "Aria", "Deniz",
	"Emre", "Selin", "Kaan", "Ece", "Arjun", "Chen", "Lars", "Ines", "Tariq", "Marta", "Sami", "Elif",
	"Nico", "Lena", "Pablo", "Freya", "Malik", "Anya", "Tomás", "Hana", "Viktor", "Leila"]
const LAST := ["Ortega", "Haddad", "Sato", "Novak", "Lindqvist", "Okafor", "Moreau", "Kaya", "Petrov",
	"Costa", "Fischer", "Ricci", "Volkova", "Tanaka", "Berg", "Mendes", "Arslan", "Duval", "Nakamura",
	"Silva", "Hartmann", "Kowalski", "Larsen", "Yılmaz", "Aydın", "Brennan", "Varga", "Esposito",
	"Lund", "Quinn", "Reyes", "Soto", "Takeda", "Weber", "Zhou", "Demir", "Çelik", "Morales",
	"Hale", "Ibsen", "Kurt", "Marin", "Navarro", "Park"]

const SPONSORS := ["Lumo Energy", "Kanat Air", "Pixel Fizz", "Zeytin Bank", "Northwind Tea",
	"Orbit Phones", "Bolt Bikes", "Simit & Co", "Blue Koi Sushi", "Atlas Logistics", "Mira Watches",
	"Vela Shoes", "Comet Cola", "Tidal Insurance", "Kiln Coffee", "Nova Games", "Pine Outdoors",
	"Harbor Freight Lines", "Lale Cosmetics", "Hexa Robotics"]
const SPONSOR_COLORS := ["ffd23f", "3a86ff", "ff5d8f", "2a9d8f", "a3e635", "8338ec", "ff7a1a",
	"e9c46a", "4cc9f0", "6b7280", "e5e7eb", "f15bb5", "e63946", "06d6a0", "a16207", "7c3aed",
	"16a34a", "0ea5e9", "f472b6", "94a3b8"]

# Sponsor goals. "hard" scales the pay: harder goals pay more.
const GOALS := {
	"top": {"text": "Finish in the top %d", "hard": [[10, 0.6], [6, 1.0], [3, 1.6]]},
	"quali": {"text": "Qualify in the top %d", "hard": [[10, 0.6], [6, 1.0], [3, 1.5]]},
	"gain": {"text": "Gain %d places from the grid", "hard": [[2, 0.7], [4, 1.1], [6, 1.5]]},
	"both": {"text": "Both cars in the top %d", "hard": [[12, 0.7], [10, 1.0], [6, 1.6]]},
	"mate": {"text": "Beat your teammate", "hard": [[0, 0.8]]},
	"pit": {"text": "Pit stop under %.1f s", "hard": [[4.6, 0.6], [3.6, 1.0], [3.0, 1.5]]},
}

const PARTS := {
	"engine": {"name": "Engine", "what": "Top speed and acceleration"},
	"aero": {"name": "Aero", "what": "Grip in fast corners"},
	"brakes": {"name": "Brakes", "what": "Shorter braking"},
	"chassis": {"name": "Chassis", "what": "Grip in slow corners, kinder to tyres"},
}
const PART_ORDER := ["engine", "aero", "brakes", "chassis"]
const MAX_LEVEL := 20

const TYRES := {
	"S": {"name": "Soft", "grip": 1.07, "wear": 1.7, "col": "e8433a"},
	"M": {"name": "Medium", "grip": 1.0, "wear": 1.0, "col": "f2c94c"},
	"H": {"name": "Hard", "grip": 0.945, "wear": 0.6, "col": "eeeeee"},
}

const CREW := {
	"stop": [4.2, 3.6, 3.1, 2.7, 2.35],
	"perfect": [0.055, 0.07, 0.085, 0.1, 0.115],
	"good": [0.14, 0.165, 0.19, 0.215, 0.24],
	"train": [180000, 420000, 900000, 1600000],
	"upkeep": [8000, 15000, 25000, 40000, 60000],
}

const START_MONEY := 600000
const RUNNING_COST := 15000  # per race, before the league multiplier
const RIVAL_PACE := {"easy": 0.965, "normal": 1.0, "hard": 1.015}


static func part_cost(level: int) -> int:
	# price of going from `level` to `level + 1`
	return int(round(12000.0 * pow(float(level), 1.5) / 5000.0)) * 5000


static func lvl_t(level: float) -> float:
	return clampf((level - 1.0) / float(MAX_LEVEL - 1), 0.0, 1.0)


## Physics numbers for a car from its part levels.
static func car_params(parts: Dictionary) -> Dictionary:
	var e := lvl_t(parts.get("engine", 1))
	var a := lvl_t(parts.get("aero", 1))
	var b := lvl_t(parts.get("brakes", 1))
	var c := lvl_t(parts.get("chassis", 1))
	return {
		"power": lerpf(480.0, 880.0, e),
		"drag": 0.00118,
		"df": lerpf(0.0018, 0.0050, a),
		"brake": lerpf(1.18, 1.52, b),
		"mu": lerpf(1.38, 1.62, c),
		"wear": lerpf(1.15, 0.85, c),
	}


static func top_speed_kmh(parts: Dictionary) -> float:
	var p := car_params(parts)
	return pow(p.power / p.drag, 1.0 / 3.0) * 3.6


static func money(v: float) -> String:
	var neg := v < 0.0
	var a := absf(v)
	var s := ""
	if a >= 1000000.0:
		s = "$%.2fM" % (a / 1000000.0)
		s = s.replace(".00M", "M")
	elif a >= 1000.0:
		s = "$%dK" % int(round(a / 1000.0))
	else:
		s = "$%d" % int(a)
	return ("-" if neg else "") + s


static func col(hex: String) -> Color:
	return Color.html(hex)


static func lap_time(t: float) -> String:
	if t <= 0.0 or t > 3600.0:
		return "-:--.---"
	var m := int(t / 60.0)
	var s := t - m * 60.0
	return "%d:%06.3f" % [m, s]


static func gap_text(g: float) -> String:
	return "+%.1f" % g if g < 60.0 else "+%dm %ds" % [int(g / 60.0), int(fmod(g, 60.0))]


static func ordinal(n: int) -> String:
	if n % 100 >= 11 and n % 100 <= 13:
		return "%dth" % n
	match n % 10:
		1:
			return "%dst" % n
		2:
			return "%dnd" % n
		3:
			return "%drd" % n
	return "%dth" % n
