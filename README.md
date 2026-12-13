# Lanterndeep

[![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![make.fun rank](https://make.fun/badge/best-maze-game-20261212-1200/Baekdegil/best-maze-game-20261212-1200-entry/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![make.fun reward](https://make.fun/badge/best-maze-game-20261212-1200/Baekdegil/best-maze-game-20261212-1200-entry/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

Entry for the make.fun bounty [Make the best maze game](https://make.fun/bounty/best-maze-game-20261212-1200).

Eight mazes down, one lantern, one moth, and the wardens are listening.
In each depth of **Lanterndeep** you hunt the brass key through corridors
you have never seen, open the barred gate, and reach the golden exit
before your lantern oil — the clock — runs out. Your **lantern moth**
scouts ahead along the route and maps every cell it passes, then circles
back to your light; your map fills in as you both go, and every newly
mapped cell pays score. Step into a **moonwell portal** and its twin
flings you across the maze; crack **treasure chests** in the dead ends
for +300 and oil or a bell; find the **shears** and cut through **vine
gates** choking the shortcut corridors; mind the **cracked floors** —
cross one and it crumbles into a pit behind you, so the wrong turn can
cost you the way back. Ring the bell to stun the wardens hunting your
light and map the dark around you. From depth 3 a **hound** joins the
hunt — faster than any warden, and it smells your lantern from further
away. Every depth has a **par time** and stamps your **expedition
journal** with its rank; eight **achievements** wait along the way.
Clear all eight realms — the Mossy Gate, the Flooded Vault, the
Vine-Choked Gallery, the Ember Halls, the Frost Archive, the Moth
Observatory, the Crystal Hollow and the Gloaming Heart — each bigger,
darker and better guarded than the last, or the deep keeps your lantern.

## How to play

Open `game/index.html` in a desktop browser — no build step, no network,
everything runs from the game's own files. With no seed in the address
the run uses the **daily seed**, so everyone gets the same eight mazes
today.

- **WASD / arrow keys** — move · **Shift** — sprint (watch the stamina bar)
- **Click a corridor** — walk there along a found path (it routes around
  moonwells, vine gates, crumbled floors and the exit; click a moonwell
  itself to step in)
- **Space** — ring the bell: stuns nearby wardens and the hound, maps the dark
- **P** — pause · **M** — mute · **R** — restart the run

## The game

- A complete, timed and counted run: lantern-oil countdown per depth,
  total run time against the summed par times, steps taken, gems, chests
  opened, moonwells used, vine gates cut, floors crumbled, cells the
  moth mapped, keys, wardens stunned, a final score, an S/A/B/C run
  rank, an expedition journal of eight depth stamps and eight
  achievements (First Chest, Moth Scout, Vinecutter, Mind the Floor,
  Bell Ringer, Untouched Depth, Cartographer, Deep Delver).
- The exit is always marked (gold ★ on the map, compass with steps and
  direction, edge arrow in the maze) — finding the way to it, key first,
  is the game. The map fills as you and the moth explore, shows explored
  %, and marks the moth, vine gates, cracked floors, shears, chests,
  moonwells, wardens and the hound once mapped.
- Tools that change the route: the brass key and its gate, the lantern
  moth scout, moonwell portals (depth 2+; the far well usually waits
  past the gate, though the exit still wants the key), shears and vine
  gates (cutting one opens a shortcut, +100), cracked floors that
  crumble behind you (never so as to strand the key or exit), treasure
  chests (+300, alternating +10s oil and +1 bell), the bell, sprint
  stamina, oil flasks (+14s), spare hearts, and a chalk trail marking
  where you have already walked.
- Wardens patrol, then hunt when your lantern is near; from depth 3 one
  is a hound that runs faster with a wider hunting radius. A catch costs
  a heart and 5 seconds. Spike traps cost 5 seconds and slow you. Mazes
  have loops, so there is usually a second way round — if you have
  mapped it, and if the floor behind you has not crumbled. Corridors are
  pale flagstone against dark raised stone in every realm — moss,
  floodwater, hanging vines and gallery flowers, embers, frost, star
  inlay and crescents, crystal shards and violet mushrooms grow on the
  walls as you descend, and motes drift in the lantern light.
- Synthesised WebAudio sound (footsteps, key, chest, moonwell, gate,
  bell, shears, vines, crumbling stone, achievements, hurt, victory) —
  no audio files. Seeded play: `?seed=N` replays the same eight mazes,
  `?shot=cover|early|deep|victory` stages the screenshot scenes by
  playing the real rules, and `?test=1` plays a full scripted run.

## Layout

- `game/index.html` — the page; `game/src/main.js` — boot and the one loop
- `game/src/world.js` — the rules: run, depths, moth, wardens, timer, score
- `game/src/maze.js` — maze generation and pathfinding
- `game/src/render.js` — lantern viewport, filling map, compass, HUD
- `game/src/config.js` — the eight depths and their palettes
- `game/src/random.js` — seeded RNG · `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesised sounds · `game/src/shots.js` — the
  autopilot and the four screenshot scenes
- `main.ts` — hands the game in (Node 22, standard library only)
