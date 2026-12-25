# Breach City

![Breach City at dusk: five islands, an airship platform and a container port](docs/city.webp)

A company network is invisible, so this turns one into a city you can walk through. Every building is a computer. Every car is network traffic. A drawbridge is a firewall. When an attacker gets into a machine, its windows turn red. When ransomware hits, the lights go out.

You pick a side and do the work by hand.

- **Break in (red team).** Sweep the network with a scanner, write a letter somebody will believe, work out a password from the notes on a desk, talk your way past the help desk, carry data out below the alarm line. Every step moves the suspicion bar: clean work a little, loud or clumsy work a lot. Lie low and it sinks. When it is full, you are caught.
- **Hold the city (blue team).** Spend a small budget, then read the records, search machines with a torch, call people back, pull the right cable, raise a bridge without stranding the trucks on it. Too little and the city falls. Too much and nobody can work.

New to this? **Start here** on the first screen plays one whole beginner level with you, from the first click to the win, and says why each part matters. Get caught and you learn why, then try again. After that you can take the other side and stop the same kind of attack.

The company, Orlo Freight, is made up. The ways in are not.

## The eight stories

Each one plays from both sides, on three levels, and is modelled on a real breach. A story keeps its theme, but no two games are alike: each deals another task, another person to begin with, another day (payday, a storm, half the security team ill) and other surprises on the way.

| Story | How it starts | Modelled on |
|---|---|---|
| The invoice | A clerk opens a fake invoice | Ireland's health service, 2021 |
| The forgotten login | An old account with a reused password | Colonial Pipeline, 2021 |
| The trusted update | A supplier's update carries something extra | SolarWinds, 2020 |
| The helpful assistant | An email written for the AI, not for a person | EchoLeak, 2025 |
| The silent port | A way in for the service team leads to the port | Port of Nagoya, 2023 |
| The helpful help desk | One friendly phone call | MGM Resorts, 2023 |
| The familiar face | A video call where the boss is not the boss | Arup, 2024 |
| The unpatched window | A hole that was made public this morning | MOVEit, 2023 |

## The tools

Twelve for each side, and every one is a small job for your hands: a scanner, a letterbox, a key ring and a forger's pen for the attacker, a log reader, a torch, a phone and a patch kit for the defender. Each comes in three kinds, so the same tool does not mean the same puzzle. Every puzzle can be solved, says what finished looks like, and helps when you are stuck. In a hurry, the quick way gives an ordinary result.

## What else is in the city

- **Look inside.** Click a building and its front opens. The rooms fit the real shape of the building and show what the computer does, who works there and what an attacker would want. The people in them are modelled and animated in Blender.
- **Talk to the assistant.** Six hands-on jobs about AI security: find orders hidden in letters, set the guards, and see what each guard costs.
- **Field guide.** 73 short lessons and 28 real breaches from 2013 to December 2026, each with its sources. Techniques carry their MITRE ATT&CK numbers.
- **Ask the night desk.** Ask how to play, what a word means or what happened in a real breach. It looks things up on your device and sends nothing anywhere.
- **Every small word explains itself.** Anything with a dotted line can be clicked.

This teaches how attacks work and what stops them. It contains no exploit code, commands or attack tools.

## How it works

- **Rules decide what is possible, your hands decide how well it goes.** `src/game` is a small engine where both sides act on machines, logins and connections. Each tool in `src/tools` hands it one number: how cleanly you worked. The same seed always gives the same game.
- **No peeking.** The engine never hands the interface something the player should not know. Tests check that.
- **The city is a view of the game.** Events become beats on a timeline, and what the city looks like at any second is worked out from that timeline. That is why an attack can be rewound.
- **One mesh for every building.** A tiny data texture tells the graphics card whether each building is lit, red, dark, unknown, or opened up.
- **It adapts.** The site picks a detail level for your device and lowers it if frames take too long. You can choose your own in the settings. Without 3D it draws the same game as a map.
- **Real models.** Buildings, bridges, cars, trees, boats, people and the loading picture were made in Blender by scripts in `art/`. Moving parts are Blender clips too, read into small tables for the graphics card. When a bridge goes up is still up to the game. The boats, keys, pipes and faces inside the tools are photos of Blender models as well, taken by the scripts in `art/tools`.
- **Proven to be solvable.** Test players that see only the screen, with a normal hand and a normal reaction time, play every kind of every tool.
- **Reports tell the truth.** The tests play hundreds of games in very different styles and hold every report against what really happened in them.

## Run it

You need [Node.js](https://nodejs.org) 22.12 or newer.

```
npm install
npm run dev
```

Then open http://localhost:5198.

| Command | What it does |
|---|---|
| `npm test` | Rules, balance, tools, content, city plan and every 3D model |
| `npm run build` | Type check and production build, ready to be served from `dist` |
| `npm run preview` | Serves that build |

These play the game in a real browser, Edge or Chrome. Keep `npm run dev` running in another window.

| Command | What it does |
|---|---|
| `node tools/smoke.mjs` | Plays like a first-time visitor, on a computer and on a phone |
| `node tools/tutorial-check.mjs` | Plays the whole tutorial by mouse or by touch |
| `node tools/every-button.mjs` | Presses every button on every screen |
| `node tools/layout-check.mjs` | Measures every screen at eight sizes: nothing overlaps, nothing is cut off |
| `node tools/text-check.mjs` | Is every text easy to read, from a small phone to a very large monitor? |
| `node tools/flicker.mjs` | Counts pixels that flash while the view moves |
| `node tools/playthrough.mjs` | Plays all sixteen games from start to finish |

Only needed to change the art. The Blender scripts are in `art`. Run one like this: `blender -b --factory-startup -P art/props/harbor.py -- jetty`.

| Command | What it does |
|---|---|
| `node tools/pack-models.mjs` | Repacks Blender exports from `art/export` into `models` |
| `node art/tools/pack.mjs` | Packs the photos from `media/tools-art` into `src/tools/art` |

| Folder | What is in it |
|---|---|
| `src` | The page and everything that runs in it: rules, city, tools, texts |
| `models`, `public` | 3D models, pictures and music, ready to be served |
| `art` | The Blender scripts behind every model and picture |
| `tests`, `tools` | Automatic tests, and scripts that play the game in a real browser |
| `config` | Settings for the build and the type check |

Add `?quality=low`, `medium` or `high` to the address to force a detail level, or `?flat` for the map.

## Credits

Built by [Marco Ponce](https://poncema4.vercel.app) with Claude. Music by Kevin MacLeod ([incompetech.com](https://incompetech.com)), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), details in [`public/music/CREDITS.txt`](public/music/CREDITS.txt). Typeface: Overpass. Code: MIT license.
