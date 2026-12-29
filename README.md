# Office Dungeon

A magic shooter for the whole office. Everyone joins from their own phone, in the browser. Nothing to install.

**Play it:** https://office-dungeon-ebon.vercel.app

## How it works

1. One person starts a game and gets a 4-letter code and a QR code.
2. Everyone else scans it, picks a name and one of 12 characters, and is in.
3. The host picks a mode and presses Start.

| Mode | Rules |
|---|---|
| **Last One Standing** | Two random teams. The winning team is split into two new teams, again and again, until the last 3 fight each other. 12 people go 6 v 6, 3 v 3, last 3, winner. |
| **Most Knockouts** | Everyone against everyone for 3 minutes. If you fall you are back in 3 seconds. |

Left thumb walks, right thumb aims and shoots, a tap on the right shoots the nearest opponent. On a computer: WASD, mouse, space. Triple shots, long shots, bombs and hearts appear on the map. The small map shows your team as green dots and opponents as red squares.

**The whole office:** an arena holds up to 12. With more people, several arenas play at once and their winners meet in a final. The limit is 60 players and 100 people in total. A TV can join with "just watch".

## Choices I made

- **A game with short rounds.** A round takes about half a minute to a minute and a half, so it fits in a break, and people who are out can watch.
- **The server decides everything.** Phones only send what the thumbs do. The server moves players, checks hits and counts knockouts, so a changed phone cannot cheat its way to speed or hits. (An aim helper on someone's own phone would still work.)
- **It feels instant anyway.** Your phone shows your own steps at once, using the same code as the server, and corrects itself when the answer comes. Other players are shown about 0.12 seconds late so they move smoothly. Because of that, the server judges a shot by what its shooter saw, looking back half a second at most. The price: now and then you are hit just after you stepped aside.
- **Dropped phones come back.** Each phone keeps a secret for its player. After a lost signal it reconnects by itself as the same player, in the same place.
- **Two lines instead of one.** Lines to Vercel are cut now and then (see below). So each phone keeps two open, to two addresses. Both carry the same steps and the same picture, so if one is cut the other plays on. If both die together, the phone opens new ones and carries on in the same place. The price is about twice the data.
- **Fair maps.** Every map is written as one half and mirrored. If teams are uneven, the smaller team gets more hearts. Characters only change looks.
- **Works on an upright phone.** The game turns itself sideways, so it also works with rotation locked.
- **No database, no accounts.** An event lives in the memory of one process and is gone afterwards.
- **The art** comes from my own project [Repo Dungeon](https://github.com/samvermaaa/repo-dungeon). Python scripts build 3D models in Blender, and three.js draws them small and turns them into pixel art. I added 11 characters, two maps' worth of scenery and the pick-ups.

## Hosting

The page is static on Vercel. `api/create.js` starts one Vercel Sandbox (a small machine, in Mumbai) for each event, and the phones connect to it with a WebSocket. I chose this because all phones of one event must reach the same process.

Limits of this setup: an event can last 45 minutes on the free plan, and if its machine stops, the event is lost. For regular use at a company I would run `server/main.js` on one small always-on server.

## Run it yourself

Needs Node 22 or newer.

```
npm install
npm start        # then open the address it prints on your phones, on the same Wi-Fi
npm test
npm run crowd    # 60 simulated phones against a running server
```

To rebuild the art: `blender --background --factory-startup --python art/pieces.py -- assets`

| Folder | What is in it |
|---|---|
| `shared/` | Rules, maps and movement, used by both the server and the phones |
| `server/` | One match (`match.js`), the tournament (`event.js`, `tournament.js`), the connections (`hub.js`) |
| `client/` | Drawing, controls, and the pages |
| `art/` | Blender scripts |

## What was tested

- 38 automatic tests: rules, no cheating with speed or fire rate, shots that count when they touch what the shooter saw, cut lines, fair and connected maps, every crowd from 2 to 60 ending with one winner, and a final that is still played when everybody's internet fails for a while.
- 60 simulated phones against a real Vercel Sandbox in Mumbai, while one phone lost its connection every 4 seconds:

| Where the phones ran | Mode | Length | Lines cut by the network | Came back as the wrong player | Round trip, typical |
|---|---|---|---|---|---|
| A second machine at Vercel | Last One Standing | 2 min | 0 | 0 | 4 ms |
| A second machine at Vercel | Most Knockouts | 6.4 min | 0 | 0 | 4 ms |
| My laptop on my home internet | Most Knockouts | 6.4 min | 216 | 0 | 107 ms |

- The server used about 8% of one processor core or less in these runs. A new game took 5 to 6 seconds to open.
- On the live link: 24 simulated phones played a whole tournament from my home internet. Lines were cut 18 times, everyone came back as the same player, and one winner was found.
- By hand in a desktop browser at phone size, against computer players.
- A first try on a real phone found three problems: a background that seemed to lag, shots that touched but did not count, and "connection lost" about 5 times in 2 minutes. All three are changed since. The new version has not been tried on a phone yet.
- After the change, one player on the live link from my home internet, 8.6 minutes of play: 7 lines were cut, twice both at once. "Connection lost" never appeared, and the longest freeze was 1.6 seconds. In an earlier 11.5-minute run there was a bad stretch with freezes up to 4.5 seconds. I found and fixed one cause of it, but not all of it is explained.

**Known problem:** from my home network, lines to Vercel are cut every one to five minutes, even with only 6 connections. In a 7-minute comparison, lines to Google and Cloudflare were never cut, but lines to Vercel were, including plain web page requests. Between two machines inside Vercel there were no cuts. So the cause is at Vercel's entrance or on the way to it, and I do not know which. After my heavy tests Vercel also showed its automatic browser check to my network, so its protection against floods may be part of it. The game deals with it by keeping two lines open (see above). An office that sees this often should run the game on its own always-on server.

The table and the 24-phone run are from before the second line was added. With two lines each, 60 simulated phones inside Vercel played 6.4 minutes with no cuts, and the server used about 7% of a core.

**Not tested yet:** the newest version on real phones, a real crowd, and mobile networks.

MIT licence.
