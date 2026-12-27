# Rainline

Nell and Plip are the watering team for the seaside city of Luma Bay. While they were on holiday, the cleaning robots decided that plants are mess. A short third-person 3D adventure made with three.js.

There are two editions in this repo:

- `pc/`: **The Big Tidy-Up**, the PC edition. Three districts to bring back to life and a boss, built for keyboard and mouse or a controller.
- `index.html` in the main folder: **The Empty Crossing**, the earlier phone demo.

## Play it locally

It needs a small web server, because browsers block game files opened straight from a folder:

```
python3 -m http.server
```

Then open http://localhost:8000/pc/ for the PC edition, or http://localhost:8000 for the phone demo.

## Controls

| Action | Keyboard | Controller | Phone |
| --- | --- | --- | --- |
| Move / look | WASD / mouse | sticks | left thumb / right thumb |
| Jump, hold to glide | Space | A | wing button |
| Grapple | E | B | hook button |
| Zap | F or click | X | bolt button |
| Water | Q | Y | drop button |

## What's where

Each edition has the same layout:

- `index.html`: page, menus and on-screen buttons
- `js/main.js`: story, quests, robots and the main loop
- `js/foes.js` (PC only): Snippers, Dust Bunnies, Heartbloom flowers and Big Tidy
- `js/intro.js`, `js/station.js`: the train arrival and Promenade Halt
- `js/world.js`, `js/plants.js`: the city, terrain and every plant
- `js/actors.js`, `js/player.js`: characters, movement and camera
- `js/env.js`, `js/fx.js`, `js/audio.js`: light, water, effects and sound
- `assets/`: sky paintings and character models

`tools/` holds the scripts that generate the assets.

three.js and three-mesh-bvh load from jsDelivr, so there is nothing to install or build.
