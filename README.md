# Lanterndeep

[![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![make.fun rank](https://make.fun/badge/best-maze-game-20261212-1200/marianofowler/best-maze-game-20261212-1200-entry/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![make.fun reward](https://make.fun/badge/best-maze-game-20261212-1200/marianofowler/best-maze-game-20261212-1200-entry/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

Entry for the make.fun bounty [Make the best maze game](https://make.fun/bounty/best-maze-game-20261212-1200).

Five mazes down, one lantern, and the wardens are listening. In each depth
of **Lanterndeep** you hunt the brass key through corridors you have never
seen, open the barred gate, and reach the golden exit before your lantern
oil — the clock — runs out. Your map fills in as you walk, and every newly
mapped cell pays score, so the wrong turn is never entirely wasted. Step
into a **moonwell portal** and its twin flings you across the maze; crack
**treasure chests** in the dead ends for +300 and oil or a bell; ring the
bell to stun the wardens hunting your light and map the dark around you.
From depth 3 a **hound** joins the hunt — faster than any warden, and it
smells your lantern from further away. Every depth has a **par time**:
beat it for an S rank on the depth, and finish the run fast with treasure
to spare for an S-rank escape. Clear all five depths — the Mossy Gate, the
Flooded Vault, the Ember Halls, the Frost Archive and the Gloaming Heart —
each bigger, darker and better guarded than the last, or the deep keeps
your lantern.

## How to play

Open `game/index.html` in a desktop browser — no build step, no network,
everything runs from the game's own files.

- **WASD / arrow keys** — move · **Shift** — sprint (watch the stamina bar)
- **Click a corridor** — walk there along a found path (it routes around
  moonwells and the exit; click a moonwell itself to step in)
- **Space** — ring the bell: stuns nearby wardens and the hound, maps the dark
- **P** — pause · **M** — mute · **R** — restart the run

## The game

- A complete, timed and counted run: lantern-oil countdown per depth,
  total run time against the summed par times, steps taken, gems, chests
  opened, moonwells used, keys, wardens stunned, a final score and an
  S/A/B/C run rank.
- The exit is always marked (gold ★ on the map, compass with steps and
  direction, edge arrow in the maze) — finding the way to it, key first,
  is the game. The map fills as you explore and shows explored %.
- Tools that change the route: the brass key and its gate, moonwell
  portals (depth 2+; the far well usually waits past the gate, though the
  exit still wants the key), treasure chests (+300, alternating +10s oil
  and +1 bell), the bell, sprint stamina, oil flasks (+14s), spare
  hearts, and a chalk trail marking where you have already walked.
- Wardens patrol, then hunt when your lantern is near; from depth 3 one
  is a hound that runs faster with a wider hunting radius. A catch costs
  a heart and 5 seconds. Spike traps cost 5 seconds and slow you. Mazes
  have loops, so there is usually a second way round — if you have
  mapped it. Corridors are pale flagstone against dark raised stone in
  every depth — moss, floodwater, embers, frost and violet mushrooms
  grow on the walls as you descend, and motes drift in the lantern light.
- Synthesised WebAudio sound (footsteps, key, chest, moonwell, gate,
  bell, hurt, victory) — no audio files. Seeded play: `?seed=N` replays
  the same five mazes, `?shot=cover|early|deep|victory` stages the
  screenshot scenes by playing the real rules, and `?test=1` plays a
  full scripted run.

## Layout

- `game/index.html` — the page; `game/src/main.js` — boot and the one loop
- `game/src/world.js` — the rules: run, depths, wardens, timer, score
- `game/src/maze.js` — maze generation and pathfinding
- `game/src/render.js` — lantern viewport, filling map, compass, HUD
- `game/src/config.js` — the five depths and their palettes
- `game/src/random.js` — seeded RNG · `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesised sounds · `game/src/shots.js` — the
  autopilot and the four screenshot scenes
- `main.ts` — hands the game in (Node 22, standard library only)
