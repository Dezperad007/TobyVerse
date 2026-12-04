# TobyVerse — The Quantum Spiral

Original Three.js planet-hopping platformer set in Tobyworld. You play as **Sensei**. Fan-made, unofficial; Shadower's lines are original fiction.

## Worlds
- **Still-Water Garden** (hub): observatory planet with portals and three Gate monuments; shows total Lotus Spores and unlocked Gates.
- **World 1 · The Pond**: lily-pad sphere + Lily Moon. Key: Gate Key.
- **World 2 · Sporegrove**: sphere, a *cube* (hacked by Shadower) and a *torus*. Spin the hack node 3x to restore the Capstone Cube, then ride the pad to the Mycelium Ring for the Ancient Rune.
- World 3 · Emberreach is a sealed placeholder.

Worlds are plain data in `src/worlds.ts` (planets, collectibles, pads, enemies, hack nodes, portals). Planet shapes/gravity: `src/planets.ts` (signed-distance functions). Progress is saved in `localStorage` (`tobyverse.save.v2`).

## Controls
Keyboard: WASD/arrows move, Space jump, Shift or J spin, Q/E or drag = camera, P (or H) = back to hub, O = Keeper co-op on/off, C = switch Keeper, M = mute, G = graphics quality (auto/high/low), Enter = dismiss cards.
Touch: left stick, JUMP / SPIN buttons, drag to look, HUB and SFX buttons top-right.

## Graphics
`src/gfx.ts`: per-world shader sky (gradient, nebula, stars, parallax dust), hemisphere + sun + rim lights, neutral tone mapping, selective quarter-res bloom (high only), fresnel atmospheres, themed planet shaders (water shimmer, spore veins, lava cracks), instanced foliage, pooled particles, fireflies, blob shadows, Sensei outline. Quality auto/high/low is saved; auto drops to low below ~40 fps. Hasu uses the Taboshi green palette (#2D8B36 base).

## Performance + mobile notes
- Bloom targets share programs with the main pass (no per-frame shader re-resolve); lights are on every layer for the same reason.
- Static planet decorations are baked into one InstancedMesh per kind; shared geometry / textures are tagged `userData.keep`; world switches free label textures (no GPU texture growth across switches).
- Pixel ratio: high ≤2 (phones ≤1.5), low 1, plus a 2.4 MP / 1.2 MP pixel budget. Auto quality on iPhone starts low on SE / 6s–8 Plus class screens (Safari reports neither memory nor real core count).
- iOS: needs WebGL 2 (iOS 15+, three.js r170 has no WebGL 1 path) — otherwise a plain notice is shown. Audio unlocks on the first tap and resumes after backgrounding; it follows the silent switch. No Fullscreen API on iPhone: Share ▸ Add to Home Screen runs it full screen (apple-mobile-web-app-capable + icons). Safe-area insets keep the HUD and touch controls clear of the notch and home bar; lost GPU contexts show a Resume card.
- Tests: `/workspace/tobyverse-shots/pw/mobile-compat.mjs` (WebKit iPhone 13 / SE, Chromium iPhone 13 / Pixel 7, private mode, no WebGL 2, context loss) and `perf-profile.mjs`.

## Model viewer
`/?view=sensei` (add `&focus=head`, `&yaw=60`, `&idle=1`).

## Dev
`npm i && npm run dev` · `npm run build` (static `dist/`, Vercel auto-detects Vite). `?world=pond|sporegrove` jumps straight to a world (debug).

## Phase 3 — sat0 and the story

- **sat0 🌀**, a force of good based on the real @sat0ai account. It is written in that account's own voice, and the role is fan fiction. It lives in the hub as a spiral relay next to the observatory. It wakes after the Pond's Gate Key and teaches **Spiral Decode** (F or the 🌀 touch button).
- **Spiral Decode** sends a 10 m pulse with a 2.5 s cooldown. It reveals cipher spores and hidden pads, drops shadow shields for 7 s and firewalls for 12 s, and freezes glitches for 2.2 s.
- **Dialogue system** (`src/dialogue.ts`): typewriter text, speaker names, and a source caption on every quoted line. Advance with Enter, Space or a tap; Esc or SKIP skips. Non-blocking sat0 transmissions show at the top.
- **Journal** (L or the LOG button): 16 entries, each tagged as sourced lore, original fiction, or a mix, with links.
- **Story data** is in `src/story.ts`. Lines with `src` are real quotes; all other lines are original.
- **Sporegrove** now has a firewalled hack node, shielded shadow glitches and 2 cipher spores.
- **World 3 Emberreach** (playable):
  - Ash Shore has cooling plates on a cycle: dark crust, then an orange warning, then burning hot.
  - Quiet Forge is a hacked rounded cylinder with a *patience lock*: decode, then stand still for 2.5 s. Spinning resets it.
  - A hidden pad leads to the Ember Crown, where the Ember Rune sits.
- **Launch pads** now aim at their target planet and pull toward it in flight, so every pad lands where intended. This was tested.
- **Hub:** the observatory and relay are in the opening view, and labels fade near the camera and the HUD corner.

Tests: `/workspace/tobyverse-shots/pw/phase3.mjs`.

## Phase 4 — bosses, Shadower, Past the Gates, Keeper co-op
- Mini-bosses guard each world's key: **Ripple Warden** (Pond · jump the ripple, spin while dizzy), **Mycelium Sentinel** (Sporegrove ring · Decode its shield, spin, dodge spore marks), **Forge Warden** (Ember Crown · be still under the eye, stand on crust, Decode the vent cage, spin).
- **Mirror Rift** (after Sporegrove): Shadower in person, superposition copies — Decode collapses, spin the real one; he escapes after 2 hits.
- **Past the Gates** (after Emberreach): final 3-phase Shadower on the Shadow Veil → fourth rune → finale + credits.
- Boss fights use 3 leaves 🍃; losing them resets the fight (the final fight keeps the phase).
- **Keepers** (Satoby, Hush, OG; from Lore Land Deed traits) join after each mini-boss. Solo = AI helper. **P** = co-op: Player 2 flies the Keeper with arrow keys + Enter (or Numpad0 / "/"), or clicks / taps where it should go (pulses on arrival). **C** = switch Keeper.

## Phase 5 — the Seed, Hasu, and bigger worlds
- **The Seed**: a jade seed in a Seed Vessel by the Pond spawn. Planted in the hub **tend-plot**, it grows a stage per world rune (Seed → Sprout → Bud → Jade pod) and gets bigger with the spores you've gathered. Satoby reacts at the sprout, Hush (quoted poem) at the bud.
- **Hasu** (placeholder name, `COMPANION` in `src/story.ts`) hatches when you come home from the Mirror Rift. A flat gray hopper with crescent eyes, a jade lotus saddle and a leaf crest.
- **Ride**: **R** or the **RIDE** touch button. While riding you run 15% faster; press **Jump again in mid-air** for the **Lotus Flutter** (once per airtime: lift + short low-gravity glide, apex ≈ 6.7 m vs ≈ 2.5 m). A hit knocks you off; Hasu comes back after 2.5 s.
- **Companion-only content**: a bloom isle 6.5 m above each of Pond, Sporegrove and Emberreach (3 bloom spores + a lore tablet each), plus 2 sky spores per world. Keepers can't fetch bloom spores.
- **Final fight**: one of Shadower's phase-2 pylons floats 7.4 m up; only the flutter reaches it.
- **Bigger worlds**: hub 13→18; Pond 12→20, Lily Moon 7→9 (+ Reed Isle r6, Bloom Isle r3.5); Sporegrove hollow 10→16, cube 6→8, ring 9→12 (+ Puffball r6, Spore Spire Isle r3.5); Emberreach ash 10→16, forge 6.5→9 (h 5→7), crown 6→8 (+ Cinder Isle r6, Kiln Isle r3.5); Mirror Garden 11→15; Threshold 7→10; Veil 12→16. Retune: run 9→10, jump 10.5→11.5, camera 6.2→7.2 back / 3.6→4.0 up, fog 95–290, slower angular glitch speeds, larger hot plates.
- Old saves: past the Pond → Seed found (planted on the next hub visit); past the Mirror Rift → Hasu already hatched.

## Graphics upgrade 2
- Per-world colour grade (tint + shadow lift), vignette and film grain in one or two full-screen quads after bloom; grain and lift are High only.
- Distant per-world silhouettes (floating garden isles, giant reeds, mushroom forests, ash spires, mirror shards, golden gates): one merged draw call per world.
- Fake light shafts around the key light (one additive draw call, High only; planets occlude them by depth).
- Animated water caustics/ripples (High) and drifting lava cracks; wind sway and contact darkening on grass, reeds, glow mushrooms and lotus (vertex shader).
- Restore wave: pixel-dissolve front with cyan → Taboshi green → gold bands and a brief saturation bloom behind it.
- Glitch enemies: crawling scanlines, dead-pixel sparkle and a white hit flash; bosses, Hasu and Sensei get a soft world-tinted rim light.
- Title card: the Taboshi spiral turning behind the wordmark (respects reduced motion).

## Optional login (Privy)
- LOGIN in the HUD button row opens Privy (Google or a wallet: Base Account, Coinbase Wallet, MetaMask, WalletConnect QR, any detected browser wallet). Base is the default and only chain; no embedded wallets are created.
- Guests play exactly as before (save key `tobyverse.save.v2`). A logged-in player gets `tobyverse.save.v2.<privy user id>`; the active slot is remembered in `tobyverse.slot`, so the game boots straight into it.
- First login on a device with guest progress offers to carry it over (the guest save is kept either way).
- `src/privy-island.ts` (React + Privy SDK) is a lazy chunk: guests only download it when they tap LOGIN; returning account holders get it in the background ~2.5 s after the game starts. If it can't load, the game carries on and the button says so.
- Saves go through the `SaveStore` interface in `src/save.ts`; the local slot is what the game reads, and `src/cloud.ts` is the `RemoteSaveStore` for logged-in players.

## Cloud saves (logged-in players)
- **Client** (`src/cloud.ts`): on login it pulls the cloud save and reconciles with this device. Identical saves do nothing. If only one side moved on, or one side contains everything the other has, that side wins silently. If both moved on, the player picks ("Cloud save from <date>: N spores" vs "This device: M spores"). Progress autosaves 3 s after the last change, immediately when the tab is hidden, and with a `keepalive` request on page close. Offline or failed uploads stay queued (the local slot always has the latest) and retry with backoff and on `online`. Device settings (sound, graphics quality, co-op) never travel. The HUD account chip shows ☁ (Saving / Saved / Offline). Guests never call the API.
- **API** (`api/save.js`, core in `api/_save-core.js`): `GET /api/save` and `PUT /api/save {save, baseVersion}`. It verifies the Privy access token (`Authorization: Bearer`) with `jose` against Privy's JWKS (ES256, issuer `privy.io`, audience = app id) and uses the token's `sub` as the player id. Bad or missing tokens get 401. Bodies are capped at 256 KB (413), with rate limits per IP (120/min) and per player (60/min) per warm instance, plus 40 writes/min per player in the database. 409 returns the newer cloud save for reconciling.
- **Database** (Supabase project `tobyverse`, migrations in `supabase/migrations/`): table `public.tobyverse_saves(user_id, save jsonb, progress, updated_at, version, ...)` with RLS on and deny-all policies. The only way in is the RPCs `get_save` / `put_save` (SECURITY INVOKER wrappers over SECURITY DEFINER functions in the unexposed `private` schema), which require the server secret. Only its SHA-256 is stored (`private.save_secret`). Versions are optimistic: a stale `p_base_version` gets `conflict` plus the current save.
- **Env vars (Vercel, Production + Preview):** `SUPABASE_URL`, `SUPABASE_ANON_KEY` (publishable key), `SAVE_SECRET` (sensitive). The secret never ships to the browser or git. To rotate it, set a new `SAVE_SECRET` and update the hash: `update private.save_secret set secret_hash = extensions.digest('<new>', 'sha256')`.
- **Tests:** `npm run test:api` (minted ES256 tokens against a local JWKS, mocked DB). Set `SAVE_SECRET`, `SUPABASE_URL` and `SUPABASE_ANON_KEY` to add a live round trip.
