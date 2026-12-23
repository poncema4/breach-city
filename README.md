# Breach City

**Play it: https://breach-city.vercel.app**

A company network is invisible, so this turns one into a city you can walk through. Every building is a computer. Every car is network traffic. The drawbridge between the islands is a firewall. When an attacker gets into a machine, its windows turn red. When ransomware hits, the lights go out.

Pick a side:

- **Break in (red team).** Find a way into Orlo Freight, a made-up shipping company with 48 computers. You see only the machines you have found, every move makes some noise, and the security team is looking for you.
- **Hold the city (blue team).** Spend a small budget before the attack, then chase alerts, decide which ones are real, and cut the intruder off without stopping the whole company. You see only what your tools show you. Afterwards you can watch what really happened.

You can also walk around, fly into any building, and look inside: open doors are network services, people are logged-in accounts, keys are stored passwords.

![The harbor at dusk](docs/city.webp)

## The four cases

| Case | How it starts | Modelled on |
|---|---|---|
| The invoice | A clerk opens a fake invoice | Ireland's health service, 2021 |
| The forgotten login | An old account with a reused password | Colonial Pipeline, 2021 |
| The trusted update | A supplier's update carries something extra | SolarWinds, 2020 |
| The helpful assistant | An email written for the AI, not for a person | EchoLeak, 2025 |

Each one plays from both sides, on three difficulty levels. The field guide explains every technique and defense in plain words, with MITRE ATT&CK numbers and links to the sources.

This teaches how attacks work and what stops them. It contains no exploit code, commands or tools.

## How it works

- **The rules decide, not a script.** `src/game` is a small engine where both sides act on machines, logins and connections. A stolen password opens a door only if the network lets the traffic through and the door accepts that password. Defenses change those answers. The same seed always gives the same game.
- **No peeking.** The engine never hands the interface something the player should not know. Tests check that.
- **The city is a view of the game.** Events become beats on a timeline (`src/city/playback.ts`), and what the city looks like at any second is worked out from that timeline. That is why an attack can be rewound.
- **One mesh for every building.** All the buildings are drawn in a single call. A tiny data texture tells the graphics card whether each one is lit, red, dark or unknown.
- **It adapts.** The site picks a detail level for your device and lowers it if frames take too long. Without 3D it draws the same game as a map.
- **Real models.** The buildings, boats, airships and vehicles were made in Blender by scripts in `art/`, then packed small enough to load quickly.

## Run it

```
npm install
npm run dev
```

| Command | What it does |
|---|---|
| `npm test` | Rules, balance, content and city plan tests |
| `npm run build` | Type check and production build |
| `node tools/pack-models.mjs` | Repacks Blender exports from `art/export` into `models` |

Add `?quality=low`, `medium` or `high` to the address to force a detail level, or `?flat` for the map.

## Credits

Built by [Marco Ponce](https://poncema4.vercel.app) with Claude. Typeface: Overpass. MIT license.
