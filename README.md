# Skyward Archipelago — Ring Runner of the Shattered Coast

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/Hagai17/skyward-archipelago-dec19/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/Hagai17/skyward-archipelago-dec19/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

A complete, original flight game that plays offline in a desktop browser from
its own static files — no build step, no library, no network requests, no
image or audio assets. Everything you see and hear is drawn and synthesised
from code: nine named islands, a harbour town with cranes and a lighthouse,
wind turbines, pine forests, boats, gulls, AI traffic planes, and a little
teal-and-cream floatplane called the Kestrel (SKY·09).

## The sorties

1. **Dawn Archipelago** — thread 8 gold rings over the morning islands, then
   land on the causeway strip.
2. **Harbour Dusk** — 10 rings at last light, low over the lit harbour town,
   between cranes, traffic and the rotating lighthouse beam.
3. **Storm Canyon** — 12 rings in driving rain, crosswind gusts and
   lightning. Land to finish the tour.

Fly the rings **in order** (the gold one with the beacon pillar is next;
cyan rings queue behind it). Threading the centre pays more than clipping
the edge, and flowing ring-to-ring builds a combo multiplier. Style points
for near misses with harbour traffic and low passes over the sea. After the
last ring the objective becomes the runway: follow the glide-slope and
alignment guidance, touch down gently on **Causeway Strip 09**, roll out and
stop. Landing quality, time under par and fuel remaining all feed the final
score and an S/A/B/C/D grade. Stall the wing, ditch in the sea, hit an
island or meet another plane and the sortie is lost.

## Controls

| Input | Action |
|---|---|
| ↑ / W, ↓ / S | Pitch up / down (climbing trades speed — watch the stall) |
| ← → / A D | Bank left / right; the bank turns the nose |
| Shift / Ctrl or + − | Throttle up / down |
| Space (hold) | Boost — fast, but drinks fuel |
| B (hold) | Airbrake for the approach |
| Hold mouse | Virtual stick: pointer position steers |
| C | Camera: chase ⇄ cockpit |
| P / Esc | Pause |
| H | Help overlay |
| M | Mute |
| R | Restart sortie |
| 1 · 2 · 3 (title) | Choose sortie |
| N (results) | Next sortie |

## What's in the cockpit

A chase view over recognisable terrain with the aircraft in frame, plus a
lit six-gauge instrument panel (airspeed, artificial horizon, altimeter,
heading gyro, throttle/RPM, fuel/G), altitude and speed tapes, a compass
strip with an objective diamond, a circular minimap of the archipelago,
objective distance/bearing guidance, approach glide-slope readout, and
STALL / TERRAIN / TRAFFIC / LOW FUEL warnings. Altitude, speed and heading
are always on the HUD.

## Systems

- **Flight model** — throttle/energy management, pitch–speed trade, banked
  turns, stall with nose-drop, wind drift and storm gusts, boost fuel burn,
  judged touchdowns (greased / firm / hard / crash) and ground roll with
  go-around.
- **Terrain** — analytic island height field shared by the 3D mesh,
  collision and minimap; sand/meadow/forest/rock/snow shading, foam collars,
  wave sparkle, sun glitter.
- **World** — harbour town with lit windows, church spire, cranes, striped
  lighthouse with rotating beam, wind turbines, causeway runway with edge
  lights, PAPI-style guidance, windsock and hangar, sailboats and freighters.
- **Traffic & weather** — AI planes on harbour circuits (near-miss bonuses,
  collision ends the sortie), gull flocks, drifting cloud decks, dusk stars,
  storm rain and lightning.
- **Particles** — exhaust, boost flame, wingtip vapour in hard turns, ring
  confetti bursts, sea spray on low passes, touchdown smoke.
- **Audio** — fully synthesised WebAudio: radial engine tracking throttle,
  wind rush tracking airspeed, ring chimes, stall horn, touchdown thump and
  a landing fanfare. No audio files.
- **Determinism** — all scenery, weather and traffic derive from fixed
  seeds; the program produces byte-identical output on repeated runs.

## Run it

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Or open `game/index.html` in desktop Chrome. Screenshot scenes used for the
entry's dossier live behind `?shot=cover|harbour|storm|landing`.

## Layout

- `main.ts` — Node 22 program: copies `game/` + `screenshots/` to the output
  and writes `dossier.json` via the vendored make.fun library.
- `vendor/makefun-game.ts` — kit library, unchanged.
- `game/src/` — the game in modules: `flight-model`, `terrain`, `course`,
  `weather`, `traffic`, `particles`, `projection`, `aircraft`, `render`,
  `hud`, `audio-synth`, `input`, `world`, `shots`, `config`, `random`.
- `screenshots/` — 4 real renders of the game's own code (1280×480).

MIT licensed; see `LICENSE`.
