# Office Dungeon

A magic shooter for the whole office. Everyone joins from their own phone, in the browser. Nothing to install.

**Play it:** _link goes here_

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
- **It feels instant anyway.** Your phone shows your own steps at once, using the same code as the server, and corrects itself when the answer comes. Other players are shown about 0.12 seconds late so they move smoothly.
- **Dropped phones come back.** Each phone keeps a secret for its player. After a lost signal it reconnects by itself as the same player.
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

- 29 automatic tests: rules, no cheating with speed or fire rate, fair and connected maps, every crowd from 2 to 60 ending with one winner, and a final that is still played when everybody's internet fails for a while.
- 60 simulated phones against a real Vercel Sandbox in Mumbai, while one phone lost its connection every 4 seconds:

| Where the phones ran | Mode | Length | Lines cut by the network | Came back as the wrong player | Round trip, typical |
|---|---|---|---|---|---|
| A second machine at Vercel | Last One Standing | 2 min | 0 | 0 | 4 ms |
| A second machine at Vercel | Most Knockouts | 6.4 min | 0 | 0 | 4 ms |
| My laptop on my home internet | Most Knockouts | 6.4 min | 216 | 0 | 107 ms |

- The server used about 8% of one processor core or less in these runs. A new game took 5 to 6 seconds to open.
- 30 simulated phones on my home internet played a whole tournament with no lines cut.
- By hand in a desktop browser at phone size, against computer players.
- After the Vercel runs I made one small change, so that a page in the background stays connected. I checked that one only on my own laptop.

**Known problem:** with 60 phones on my one home connection, many lines went quiet at the same moments and were cut. Every phone reconnected by itself and each event still ended with one winner, but players would notice it. It did not happen inside Vercel, so I think it is my connection, but I have not proved that. A big office should try it on its own Wi-Fi first, or let some people use mobile data.

**Not tested yet:** real phones, a real crowd, and mobile networks.

MIT licence.
