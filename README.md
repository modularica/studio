# studio

Uzi Games (uzigames.com): the games Uzay and his dad make together.

- `/` is the public studio page (coming soon).
- `/lab/` is the Lab: Uzay's page with every game in testing, behind a sign-in, for invited players.

| Path | Game |
|---|---|
| `/lab/fish/` | Fish: a top-down koi pond game, alone or with friends in rooms (server in `fish/sunucu`) |
| `/lab/yelken/` | Rüzgâr Kaptanı: a step-by-step sailing school |
| `/lab/songbox/` | SONGbox: put characters on stage and build a song |
| `/lab/sur-muhafizi/` | Sur Muhafızı: a 20-wave tower defense |
| `/lab/sekme/` | Sekme: bounce the ball off walls to hit the target, 50 levels |
| `/lab/kar-savasi/` | Kar Savaşı: an open-world snowball fight against waves of kids |
| `/lab/kanyon/` | Kanyon: fly a jet over a canyon river, refuel, blow up the bridges |
| `/lab/tank/` | Tank Arenası: 2–8 tanks, every hit is a point; against bots or with friends in rooms (server in `fish/sunucu`) |
| `/lab/balon-yarisi/` | Balon Yarışı: a math race against a bot; four operations, each with its own 8 levels |
| `/lab/karinca-yolu/` | Karınca Yolu: send ants to capture nests; busy paths glow and speed ants up. 8 levels and same-screen 2 players |
| `/lab/kis-uykusu-oteli/` | Kış Uykusu Oteli: a hibernation hotel tycoon; seat forest animals in autumn, keep them asleep all winter, get paid in spring, build in summer. Same-screen 2 players |
| `/lab/kelime-tenisi/` | Kelime Düellosu (Word Duel; first called Kelime Tenisi): change one letter of the word that comes to you and send it back before your time runs out; a word with no way out wins the point. Two players face to face on one screen, or against a bot; Turkish (inflected words count too) and English |
| `/lab/rush-fun/` | Rush Fun: a race where your ride changes at every gate (run, motorbike, top-down car, glider), with six powers, against three bots |
| `/lab/suzul/` | Süzül: paraglide along the coast in a hand-inked 3D world; deliver letters, earn stamps for new wings, fly the daily route; two on one screen or with friends in rooms |
| `/lab/ebelemce/` | Ebelemce: first-person tag in a dark school maze; flashlight, traps, decoys, a jail and five floors; against bots or with friends using a party code |
| `/lab/yedi-tepe/` | Yedi Tepe: an open-world toy Istanbul seen from above; walk, then take any taxi, tram, ferry, speedboat, plane or helicopter and find 35 famous places. A realistic look can be switched on in settings |
| `/lab/blok-parkur/` | Blok Parkur: a 3D block parkour; 100 levels in 10 worlds (islands, forest, factory, sky, space, sea, candy, pirates, haunted mansion, dragon), each world with its own obstacles |
| `/lab/pufu/` | Pufu: take care of Pufu, a plush bear; feed him, foam him up and rinse him, put him to bed, and hop up the clouds to collect honey |

## Run locally

```sh
npx serve .
```

Deployed on Vercel: every push to `main` goes live, other branches get a preview URL. See `CLAUDE.md` for how to add a game.

Every page is behind a sign-in (Supabase Auth; anyone can sign up with just a username and password, and an account can hold several players). Play sessions, game saves and "Nasıldı?" feedback live in Supabase; `/lab/takip/` shows who played what and `/lab/yorumlar/` shows the feedback (all of it for admins). See the "Hesap sistemi" section in `CLAUDE.md`.
