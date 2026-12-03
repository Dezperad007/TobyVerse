# Tobyverse (prototype, phase 2)

Original Three.js planet-hopping platformer set in Tobyworld. You play as **Sensei**. Fan-made, unofficial; Shadower's lines are original fiction.

## Worlds
- **Still-Water Garden** (hub): observatory planet with portals and three Gate monuments; shows total Lotus Spores and unlocked Gates.
- **World 1 · The Pond**: lily-pad sphere + Lily Moon. Key: Gate Key.
- **World 2 · Sporegrove**: sphere, a *cube* (hacked by Shadower) and a *torus*. Spin the hack node 3x to restore the Capstone Cube, then ride the pad to the Mycelium Ring for the Ancient Rune.
- World 3 · Emberreach is a sealed placeholder.

Worlds are plain data in `src/worlds.ts` (planets, collectibles, pads, enemies, hack nodes, portals). Planet shapes/gravity: `src/planets.ts` (signed-distance functions). Progress is saved in `localStorage` (`tobyverse.save.v2`).

## Controls
Keyboard: WASD/arrows move, Space jump, Shift or J spin, Q/E or drag = camera, H = back to hub, M = mute, Enter = dismiss cards.
Touch: left stick, JUMP / SPIN buttons, drag to look, HUB and SFX buttons top-right.

## Model viewer
`/?view=sensei` (add `&focus=head`, `&yaw=60`, `&idle=1`).

## Dev
`npm i && npm run dev` · `npm run build` (static `dist/`, Vercel auto-detects Vite). `?world=pond|sporegrove` jumps straight to a world (debug).
