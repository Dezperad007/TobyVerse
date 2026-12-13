# TobyVerse — The Quantum Spiral

**TobyVerse** is a browser 3D platformer set in Tobyworld, the world of Toby, the blue toad. You play as **Sensei** and hop from planet to planet with spherical gravity: walk all the way around a sphere, across cubes, rings and open landscapes, gather **Lotus Spores**, restore worlds that the glitching **Shadower** has corrupted, and open the Gates. Play free at **[tobyverse.fun](https://tobyverse.fun)**, also available as a Farcaster Mini App.

Fan-made and unofficial.

## The journey

- **Hub: Still-Water Garden.** The Sacred Pond observatory, portals to the worlds, Gate Stones, the tend-plot where the Seed grows, Hasu's garden, rune lore shrines, a gravity-ring slingshot and the Purity Pool.
- **Act I:** The Pond, Sporegrove and Emberreach, plus the Mirror Rift.
- **Act II:** Waystone Belt, Mossmere, Windsong Terraces, Seven Reeds and Drift Lake.
- **Act III:** Silverfog Peaks, Dawnwalk Bowl, Patience Vault, Toll Road and The Rootwalker.
- **Act IV:** Forge of Echoes, Epoch Stone, Spiral Current, Rune Nebula, Archipelago of Deeds and The Continent.
- **Past the Gates:** the Gate Court and the finale against Shadower.
- **After the story:** the hidden fifth rune (the Blue Lily-Pad Rune) and its Sanctuary, **Infinite Summerland**, and the weekly **Sat0 Spire Rush**.

Each act has missions, world bosses and its own twists, such as ice, still-fields, echoes, shifting eras and low gravity.

## How to play

| Action | Keyboard | Phone |
| --- | --- | --- |
| Move | WASD / arrow keys | floating left joystick |
| Jump | Space | JUMP |
| Spin attack | Shift or J | SPIN |
| Spiral Decode | F or K | 🌀 button |
| Ride / hop off Hasu | R | RIDE |
| Camera | drag, wheel to zoom | drag |

Other keys: **P** back to the hub, **B** mission board, **L** journal, **V** photo mode, **M** mute, **G** graphics quality, **O** Keeper co-op, **C** switch Keeper, **T** Lotus trail (after the fifth rune).

- **Hasu**, your lotus companion, can be ridden. Riding unlocks abilities by act, such as the Lotus Flutter, Leaf Glide, Bloom Pound and Lotus Bubble.
- **Keepers** (Satoby, Hush and OG) join as helpers. In co-op, a second player on the same device controls the Keeper.
- **Spiral Decode** reveals hidden spores and pads and weakens some enemies.
- Progress saves on the device in **3 save slots** on the start menu.

## Features

- Missions and a mission board, comet challenges on cleared worlds, and purifying restored worlds.
- Boss fights, races with best times, and secrets such as Bloom Buds, Sky Lotus and the Sling Star.
- Dialogue and a journal that tell the story.
- **Photo mode** with filters and frames, and **share cards** for memories, journal entries, worlds, races and your journey.
- Optional **login** (Google or email, via Privy) adds **cloud saves** that sync across devices. Guests play without an account.
- Graphics quality auto / high / low, touch controls for phones, and Add to Home Screen support.
- Synthesized music and sound effects, generated in the browser.

## Tech stack

- [Three.js](https://threejs.org/) and TypeScript, built with [Vite](https://vite.dev/).
- Hosted on [Vercel](https://vercel.com/), with serverless functions in `api/`: cloud saves, share pages and cards, link-preview art, and anonymous event tracking.
- [Privy](https://www.privy.io/) for optional login and [Supabase](https://supabase.com/) for cloud saves and event counts.
- [Farcaster Mini App SDK](https://miniapps.farcaster.xyz/).
- Vercel Web Analytics and Speed Insights.

## Run locally

Needs Node.js 20 or newer.

```bash
npm install
npm run dev        # local dev server
npm run build      # type-check and build to dist/
npm run preview    # serve the built dist/
npm run test:api   # API tests
```

Cloud saves and event tracking need the Vercel environment variables `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SAVE_SECRET`. Without them the game still runs, and progress saves on the device. Database migrations are in `supabase/migrations/`.

Debug: `?world=<id>` jumps straight to a world.

## License

[MIT](LICENSE)
