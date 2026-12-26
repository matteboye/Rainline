# Rainline

An open-world action RPG set in a city where the monsoon has a migration route.

You play Nell Vidal, a railway engineer, with Pip, a baby Rain Ray who sneezes rainclouds. This repo holds the playable demo chapter, **The Empty Crossing**, made with three.js.

## Play it locally

It needs a small web server, because browsers block game files opened straight from a folder:

```
python3 -m http.server
```

Then open http://localhost:8000

## Controls

| Action | Phone | Keyboard | Controller |
| --- | --- | --- | --- |
| Move / look | left thumb / right thumb | WASD / mouse | sticks |
| Jump, hold to glide | wing button | Space | A |
| Grapple | hook button | E | B |
| Shock | bolt button | F or click | X |
| Pip's rain | drop button | Q | Y |

## What's where

- `index.html`: page, menus and on-screen buttons
- `js/main.js`: story, quests, robots and the main loop
- `js/intro.js`, `js/station.js`: the train arrival and Promenade Halt
- `js/world.js`, `js/plants.js`: the city, terrain and every plant
- `js/actors.js`, `js/player.js`: characters, movement and camera
- `js/env.js`, `js/fx.js`, `js/audio.js`: light, water, effects and sound
- `assets/`: sky paintings and character models
- `tools/`: scripts that generate the assets. In `tools/`, run `python3 chars.py` for the characters, or compile and run `sky.c`, then `python3 sky_finish.py`, for the skies.

three.js and three-mesh-bvh load from jsDelivr, so there is nothing to install or build.
