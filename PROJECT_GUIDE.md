# Sasta GTA: Bhaukaal Nagar: Project Guide

A full walkthrough of the codebase: what the project is, how it starts up, how a frame runs, and what each file does.
For controls, cheats and deployment steps, see `README.md`. This file covers the code.

---

## 1. What this project is

**Sasta GTA** is a free open-world game set in an Indian town, and it runs in the browser. You walk, fight, steal
vehicles (autos, Bullets, scooties, trucks, supercars, boats, a helicopter), get chased by police and then the army,
buy haircuts and clothes in shops, and hear Hindi meme dialogues.

| Thing | Choice |
|---|---|
| Language | TypeScript (strict), ES modules |
| 3D engine | **Babylon.js 9** (`@babylonjs/core`, `loaders` for glTF, `materials` for the sky) |
| Bundler / dev server | **Vite 8** |
| Backend | None. Everything runs client-side; saves go to `localStorage` |
| Hosting | Vercel (static `dist/` output) |
| Analytics | Google Analytics 4, loaded only when `VITE_GA_MEASUREMENT_ID` is set |

Most of the world is **procedurally generated in code**: the town, island coastline, buildings, signboards, textures,
roads, the auto rickshaw model, title music and city ambience. Only the characters, most vehicles, a few props and the
sound clips are loaded from files.

### Running it

```bash
npm install
npm run dev         # game at http://localhost:5173, asset browser at /asset-review/
npm run typecheck   # tsc --noEmit
npm run build       # typecheck + production build into dist/
npm run preview     # serve dist/ locally
```

---

## 2. Folder layout

```
sasta-gta/
├── index.html              ← the page: canvas, loading screen, title, HUD, pause menu, shop UI (all DOM)
├── vite.config.ts          ← Vite config: SEO plugin (site URL, robots.txt/sitemap.xml) + strips assets from dist/ when they're on R2
├── tsconfig.json           ← strict TS, bundler module resolution, only src/ is type-checked
├── package.json            ← scripts (dev/build + assets:optimize/assets:upload); Babylon + meshoptimizer deps
├── .env.example            ← VITE_GA_MEASUREMENT_ID, VITE_SITE_URL, VITE_ASSET_BASE_URL (R2) and the R2_* upload keys
├── README.md               ← player-facing docs: controls, gameplay, cheats, deploy
├── PROJECT_GUIDE.md        ← this file
│
├── src/                    ← all game code (TypeScript)
│   ├── main.ts             ← entry point: boot, loading, wiring, game states, main loop, cheats list
│   ├── world.ts            ← shared `World` service interface + `Wanted` (star level) logic
│   ├── world/              ← procedural map generation
│   │   ├── town.ts         ← island, roads, blocks, buildings, maidan, beach, jetty, helipad, colliders
│   │   ├── coast.ts        ← sea water material + beach props (palms, umbrellas, lifeguard towers)
│   │   ├── textures.ts     ← canvas-drawn textures: facades, shutters, signboards, ads, asphalt, bricks
│   │   └── rng.ts          ← seeded PRNG (mulberry32) so the town is the same on every load
│   ├── actor.ts            ← base class for anything that walks (movement, gravity, health)
│   ├── player.ts           ← the hero: combat, shooting, entering/exiting/driving vehicles
│   ├── npc.ts              ← pedestrians, police, army, cows: AI, spawning, pooling, hits
│   ├── characters.ts       ← loads rigged GLB characters, spawns tinted instances, animation & bone control
│   ├── look.ts             ← player appearance: hairstyles, hair colour, clothes, accessories (saved)
│   ├── kinnar.ts           ← the kinnar random encounter (shagun / blessing)
│   ├── vehicles.ts         ← vehicle specs, model loading, procedural auto, arcade car/boat/heli physics
│   ├── traffic.ts          ← traffic AI, parked cars, police cars, army jeeps, police helicopter
│   ├── signals.ts          ← traffic lights at junctions, street lamps, knock-over physics
│   ├── nav.ts              ← road graph, A* pathfinding, lane waypoints, GPS route
│   ├── weapons.ts          ← weapon stats, attack timings, hold poses, weapon meshes, belt rope physics
│   ├── wheel.ts            ← hold-E weapon wheel UI
│   ├── pickups.ts          ← ₹ notes, chai (health), weapon pickups
│   ├── shops.ts            ← walk-in shops (barber, clothes, gun, medical, motors) + shop UI/camera
│   ├── fx.ts               ← blood particles, splats, floating text, speech bubbles, bullet tracers
│   ├── camera.ts           ← third-person chase camera with wall avoidance and vehicle mode
│   ├── input.ts            ← keyboard, pointer-lock mouse, typed letters for cheats + virtual layer for touch (stick, buttons)
│   ├── device.ts           ← IS_TOUCH: phone/tablet detection (?touch=1 / ?touch=0 to force); adds html.touch
│   ├── touch.ts            ← on-screen controls for phones: floating joystick, drag-to-look, context buttons
│   ├── cheats.ts           ← matches typed letters against cheat codes
│   ├── minimap.ts          ← rotating radar + full-screen map with waypoints and blips
│   ├── ui.ts               ← HUD (money, health, stars, weapon, speed) + pause menu (tabs)
│   ├── audio.ts            ← Web Audio: clips, buses, 3D positioning, horns, engines, procedural music
│   ├── voiceLines.ts       ← table of Hindi voice lines (key → Hindi + English text)
│   ├── settings.ts         ← volume/graphics/mouse settings with localStorage persistence
│   ├── grid.ts             ← spatial grid over colliders: fast raycasts + nearby-only collision lists (collideNear)
│   ├── babylonFeatures.ts  ← Babylon feature modules the game relies on implicitly (collisions, picking, animations…)
│   ├── analytics.ts        ← GA4 loader + `track()` helper
│   ├── assets.ts           ← `asset(path)`: local path or R2 URL (VITE_ASSET_BASE_URL); meshopt decoder setup
│   └── style.css           ← all UI styling (HUD, menus, title, shops, death screen)
│
├── assets-src/             ← ORIGINAL models + sounds as downloaded (same layout as public/assets). Never deployed.
│
├── public/                 ← served as-is at the site root
│   ├── assets/             ← OPTIMIZED copies the game loads (built by `npm run assets:optimize`; on R2 in production)
│   │   ├── characters/     ← player_hoodie.glb + 6 NPC rigs (Quaternius)
│   │   ├── animals/        ← cow models
│   │   ├── vehicles/       ← low-poly fallbacks (car_small, sedan, suv, taxi, police, truck, bike…)
│   │   │   └── real/       ← realistic Indian vehicles (Ambassador, Bolero, Pulsar, autos, supercars…)
│   │   ├── props/          ← palm, umbrella, lifeguard tower
│   │   ├── sfx/            ← meme clips, horns, sirens, punches, engine/heli loops (.mp3)
│   │   ├── voice/          ← TTS Hindi voice lines, `<key>_f.mp3` / `<key>_m.mp3`
│   │   └── CREDITS.md      ← asset licences and authors (copied from assets-src)
│   ├── og-image.jpg, icon-*.png, apple-touch-icon.png, manifest.webmanifest  ← SEO / PWA
│
├── asset-review/           ← dev-only page for browsing and approving candidate assets
│   ├── index.html          ← grid of 3D previews / sounds with 👍/👎 and "Copy my picks"
│   ├── catalog.js          ← list of candidate Sketchfab models and sounds
│   └── catalog-v2.js       ← later additions (sounds + already-downloaded models)
│
└── scripts/                ← Node scripts for the asset pipeline
    ├── optimize-assets.mjs      ← assets-src/ → public/assets/ (WebP textures, simplify, palette+join, meshopt)
    ├── upload-r2.mjs            ← uploads public/assets to Cloudflare R2 (skips unchanged, optional CORS setup)
    ├── download-sketchfab.mjs   ← downloads the picks JSON from asset-review as GLBs into assets-src/
    └── download-vehicles.mjs    ← downloads the realistic Indian vehicles into assets-src/vehicles/real/
```

`specs/` (planning notes) and `.env` are git-ignored and stay local.

---

## 3. How the game boots (`src/main.ts`)

`main()` is one long async function that builds everything in order and moves the loading bar along:

1. **Analytics and engine.** `initAnalytics()`, create the Babylon `Engine` on `<canvas id="game">` with an adaptive render resolution (starts at up to 1.25× device pixels; see the perf block in the loop), load settings, create `Audio`. Importing `assets.ts` points the meshopt decoder at the bundled copy.
2. **Fonts.** Waits for the `Rozha One` (Devanagari) and `Anton` fonts, which the canvas-drawn signboards need.
3. **Scene and lighting.** Exponential fog, golden-hour `DirectionalLight` (sun) + `HemisphericLight`, a `SkyMaterial` skybox.
4. **World.** `buildTown(scene)` → `createSea()` → `decorateBeach()`. All colliders go into a `ColliderGrid` (`Grid.current`) for fast raycasts.
5. **Shadows and post-FX.** `CascadedShadowGenerator` (2 cascades) and a `DefaultRenderingPipeline` (ACES tonemap, bloom, grain, vignette, chromatic aberration), toggled by settings.
6. **Assets, loaded in parallel.** Character rigs (`CharacterLibrary.load`), vehicles (`VehicleLibrary.load`), and every sound and voice clip (`audio.preload`).
7. **Systems.** `Fx`, `Hud`, `Wanted`, `Pickups`, `Input`, `ChaseCamera`, then the shared **`world`** object (see §4), then `Player`, `NpcManager`, `Signals`, `TrafficManager`.
8. **Prewarm.** Spare police/army/civilian bodies and vehicles are built during loading so nothing stalls mid-game. 34 civilians, 1 cow, 18 chai and 8 weapon pickups are placed.
9. **Saved state.** The player's look and owned shop upgrades (no-jam, big mag, Chyawanprash) are restored from `localStorage`.
10. **Kinnar, shops, minimap, cheat list, pause menu, wanted-level reactions, death/respawn handlers.**
11. **Start rendering.** `scene.whenReadyAsync()` compiles shaders, the render loop starts, the loading screen fades and the title screen shows.

At the end the main objects are exposed on `window.__game`, which is handy for debugging in the browser console.

### Game states

```
"title" ──Enter / Join──▶ "playing" ◀──resume── "paused"
                              │  ▲                 ▲
                         death│  │respawn (7 s)    │ M key / pointer-lock lost
                              ▼  │                 │
                            "dead"            "playing"
```

- **title**: the camera flies through the cinematic shots in `town.shots`, NPCs and traffic keep moving, and title music plays (procedural, from `audio.ts`).
- **playing**: full simulation.
- **paused**: only the menu renders (map, settings, cheats, controls).
- **dead**: slow-motion greyscale, "GHEE KHATAM" screen, a hospital bill is deducted, then respawn at the hospital.

### The per-frame loop (`scene.onBeforeRenderObservable`)

Each frame, in this order:

1. `dt` = frame time × `world.timeScale` × 0.3 if the weapon wheel is open × 0.08 during hit-stop.
2. Cheat input (`cheats.feed`), then `shops.update`, `player.update`, `kinnar.update`, `npcs.update`, `traffic.update`, `signals.update`, `fx.update`.
3. Pickup collection (money, chai, weapons).
4. Camera: the shop camera if a shop is open, otherwise `chase.update`, with vehicle-specific distance and height and an over-the-shoulder view when holding the katta.
5. Ambience levels based on nearby moving cars and people, plus a toast when you near the map edge.
6. GPS: recompute the A* route every 0.5 s and clear the waypoint on arrival.
7. Minimap, zone name, HUD, crosshair.
8. **Adaptive quality**: every 2 s, if FPS < 45 the render resolution steps down (to at most 1.35 CSS px per rendered px); once it is at that floor and FPS is still < 42, the crowd shrinks (28–48 pedestrians). Above 57 FPS the crowd grows back first, then resolution sharpens.

`player.lateUpdate` runs after animations (`onAfterAnimationsObservable`) so it can override bones (aiming the arm, weapon pose).

---

## 4. Shared state: `src/world.ts`

- **`World` interface**: the one service object passed to every system (`scene`, `town`, `audio`, `fx`, `chars`, `settings`, `player`, `wanted`, `hud`, `spawnMoney`, `actors()`, `timeScale`, cheat flags, `signals`). Systems use it to talk to each other without importing each other directly.
- **`Wanted` class**: the 0–5 star heat level.
  - `crime(min, add)` raises the level to at least `min`.
  - `update(dt, seenByCop)`: if no cop sees you for `9 + level*5` seconds, you lose a star.
  - `blinking` is true once you have been out of sight for more than 2 s.
  - `onChange` is hooked in `main.ts` to play voice lines and show toasts.

---

## 5. File-by-file reference

### World generation: `src/world/`

| File | What's inside |
|---|---|
| **`town.ts`** (largest file) | Layout constants: `N=10` blocks per side, `BLOCK=44 m`, `ROAD=14 m`. **Island shape**: a noisy polar coastline (`coastR`, `coastDist`) decides which grid cells are land or sand (`CELLS`), keeping only land connected to the maidan. **`buildTown(scene)`** builds asphalt and sculpted beach ground, invisible collision tiles, lane dashes and zebra crossings, footpaths with black-yellow kerbs, buildings with balconies, shops, roof clutter (Sintex tanks, dishes) and hoardings, electric poles and tangled wires, the **maidan** (cricket ground, fountain, stalls, clock tower), parking spots, street trees, the sea wall, **jetty**, **helipad**, beach stalls, moored boats and jet skis, and the title-screen camera shots. A `Batcher` merges static meshes by material for performance. It also exports helpers: `groundAt`, `isWater`, `inLandCell`, `outOfBounds`, `clampToBounds`, `roadCenter`, `JETTY`, `SHORE`, `SHOP_KINDS`. |
| **`coast.ts`** | `createSea()` is the ocean plane with a procedurally generated tileable wave normal map and reflections. `decorateBeach()` loads palm, umbrella and lifeguard GLBs and scatters them on the sand. |
| **`textures.ts`** | Every texture drawn on a `<canvas>`: building facades in desi wall colours with grime, rolling shutters, **bilingual Hindi/English signboard atlases** (`SIGNS`, `SIGNS2`), ad hoardings (`ADS`), asphalt, pavers, dirt and brick. `atlasUV` picks a tile from an atlas. |
| **`rng.ts`** | `mulberry32(seed)`, `pick()` and `range()`. The seeded RNG means everyone gets the same town. |

### Characters and AI

| File | What's inside |
|---|---|
| **`actor.ts`** | `Actor` base class. Each actor has an invisible ellipsoid collider, velocity, gravity (`GRAVITY = 24`), grounded checks, health, stun timer and `gravityScale` (used by the moon cheat). Player, NPCs, police and cows all extend it. |
| **`characters.ts`** | `CharacterLibrary` loads the Quaternius GLB rigs once and spawns instances with **per-material colour tints** (skin tones, police khaki, army green). `Character` wraps one instance: animation blending (`locomotion`, `play`), facing, **procedural bone aiming** (`aimBone` for gun arm and head), foot placement, sitting pose on bikes (`pose`), and bone lookup (used by the big-head cheat). |
| **`player.ts`** | `Player extends Actor`. Handles walking, running, jumping, the melee attack timeline and hit resolution (`attack`, `resolveHit`: damage, knockback, launch, hit-stop, camera shake), **katta shooting** (raycast through the crosshair, tracer, jams, reload), weapon inventory, money, armour, `enter`/`exit` vehicles (stealing from drivers), being thrown off bikes, and `updateDriving` for cars, bikes, boats and the helicopter. `lateUpdate` applies weapon hold poses after the animation step. |
| **`npc.ts`** | `Npc` (roles `civ`, `police`, `cow`; states `wander`, `idle`, `flee`, `fight`, `dead`, `chase`, `cross`) and **`NpcManager`**: object pooling of bodies (`take`/`giveBack`/`prewarm`), spawning civilians, chat groups, police/army and cows, `hit()` (damage, money drop, crime), `runOver()`, `panic()`, AI (`think`, `thinkCow`), road crossing at zebras that respects signals, police shooting at 4★+, line-of-sight checks for the wanted system, `cowRain()` (cheat), and `attachToHand()` to put weapons in hands. |
| **`kinnar.ts`** | A timed encounter, first after about 30–40 s and then every 1–2 min. She walks up (or comes to your car window), claps and dances. Press **G** to pay ₹50 for +25 health, or leave and she calls you kanjoos. `summon()` is used by the `BADHAI` cheat. |
| **`look.ts`** | The catalogue of hairstyles, hair colours, tops, pants and extras (glasses, cap, chain) with prices. `PlayerLook` builds hair and accessory meshes on the player rig and recolours clothes. `loadLook`/`saveLook` persist the look and owned items. |

### Vehicles and roads

| File | What's inside |
|---|---|
| **`vehicles.ts`** | `VehicleKind` (auto, car_small, car_sedan, suv, taxi, police, truck, motorcycle, scooter, supercar, boat, jetski, heli) and `VClass` (car, bike, auto, truck, boat, heli). **`SPECS`**: size, speed, acceleration, grip per kind. **`REAL`**: which realistic GLBs map to each kind, with low-poly fallbacks if a file is missing. `VehicleLibrary` loads and normalises models (auto-detects nose direction with `principalYaw`). `buildAuto()` builds the **auto rickshaw procedurally**. `addTruckArt` adds the "Horn OK Please" style decoration. **`Vehicle`** handles arcade driving physics (`drive`, `move`), helicopter flight (`fly`, rotor), indicators and hazards, police light bars, two-wheeler knock-over, and AI path following. |
| **`traffic.ts`** | `TrafficManager` keeps traffic alive around the player. It spawns and despawns cars on road lanes, adds riders on bikes, follows lanes from node to node, brakes for obstacles and red lights, handles bike crashes and falls, plays nearby engine sounds, lets the player take over vehicles, and runs **wanted-level escalation**: police jeeps at 2★+, army jeeps at 5★, and a **police helicopter gunship** with a searchlight at 5★. `spawnInFront()` is used by the cheats and the motors shop. |
| **`signals.ts`** | Traffic lights at junctions where 3+ roads meet, cycling green, yellow and red per axis. `mustStop()` tells vehicles to queue and `canWalk()` tells pedestrians when to cross. Lights and street lamps can be **knocked flat** by vehicles (`knock`), which costs 1★ if you hit a signal. |
| **`nav.ts`** | The road network is an (N+1)×(N+1) grid of intersections. `nearestNode`, `snapToRoad`, **`astar`**, `route()` (used by the GPS line on the radar) and `laneWaypoints()` (left-hand-drive lanes and turns for traffic). |

### Combat

| File | What's inside |
|---|---|
| **`weapons.ts`** | `WEAPON_ORDER`: fists, belt, lathi, hockey, bat, katta. `WEAPONS` holds per-weapon damage, range, arc, timing and knockback for primary/secondary attacks, plus gun stats for the katta (clip, reload, jam chance). `HOLDS` sets how each weapon is held and swung (wind-up, follow-through, lunge, shake, hit-stop, launch). `swingCurve()` gives swing easing. `BeltRope` is a small rope simulation so the belt dangles and whips. `buildWeaponMesh()` builds the weapon models procedurally. |
| **`wheel.ts`** | `WeaponWheel`: hold E, flick the mouse towards a slice, release to equip. Time slows to 0.3× while it's open (applied in `main.ts`). |
| **`fx.ts`** | Pooled effects: blood particles, ground splats, floating damage/money text, Hindi/English speech bubbles over heads, and bullet tracers. |
| **`pickups.ts`** | Spinning ₹500 note bundles (dropped by knocked-out people, and they expire), weapon pickups (lathi, bat) and cutting chai (+40 HP). These respawn. `update()` returns whatever the player touched. |

### Shops

| File | What's inside |
|---|---|
| **`shops.ts`** | 10 walk-in shops, 2 of each kind: **barber** (hair), **clothes**, **gun** / hathiyaar bhandar (ammo, no-jam, 12-round mag, bulletproof jacket), **medical** (health, Chyawanprash for max HP 150), **motors** (buy a vehicle, which gets parked outside). Each shop has a yellow marker, a bilingual signboard and a map icon. Press F to enter. The shop has its own camera framing and a tabbed purchase UI. Purchases are saved and reported to analytics. |

### Presentation and input

| File | What's inside |
|---|---|
| **`camera.ts`** | `ChaseCamera`: orbit by mouse, collision against walls (pulls in), vehicle mode (follows heading, pulls back with speed), shoulder mode, screen shake, sensitivity and invert-Y. |
| **`input.ts`** | Key state (`down`, `pressed`), pointer-lock mouse deltas, wheel, and `typed` (letters typed this frame, for cheats). `enabled=false` ignores gameplay input while menus are open. |
| **`cheats.ts`** | Keeps a rolling buffer of typed letters and fires the matching `Cheat.run()`; `tryCode()` handles the cheat text box in Pause → CHEATS (ignores case and spaces). The cheat list itself lives in `main.ts`. |
| **`device.ts` / `touch.ts`** | On phones (`(hover: none) and (pointer: coarse)`, or `?touch=1`), `TouchControls` adds a floating joystick on foot (left half), ◀ ▶ steering and ▲ ▼ pedal buttons in vehicles, drag-to-look (right side) and buttons that change for on foot / car / boat / heli / katta, plus contextual F and ₹ buttons. They write into `Input`'s virtual layer (`pressKey`, `pressButton`, `stickX/Y`, `mouseDX/DY`), so gameplay code reads touch like keys and mouse. Phones also get lighter defaults (no shadows/post-FX/MSAA, smaller crowd and traffic, 2× render scale that never drops below 1×), a landscape lock on Join, and a rotate-your-phone screen in portrait. |
| **`minimap.ts`** | Bakes the town layout (`town.rects`) once into an image. `draw()` renders the **rotating circular radar** with blips (police flashing red/blue, money, shops, kinnar) and the GPS route. `drawFull()` draws the pause-menu map with zoom, pan, labels and click-to-waypoint (`screenToWorld`). |
| **`ui.ts`** | `Hud`: toasts, money ticker, money delta flash, hurt flash, zone banner, health/armour bars, stars, weapon/ammo, speed or "BHAAG!", context prompt, driving help, indicators. `PauseMenu`: tabs for Map, Settings (sliders and toggles), Cheats and Controls. |
| **`style.css`** | All styling for the DOM UI defined in `index.html`. |
| **`index.html`** | Not just a shell. It contains the SEO meta tags, JSON-LD schema and every UI element as DOM: loading screen, title screen, HUD, crosshair, death screen, pause menu and shop panel. `main.ts` finds them by `id`. `__SITE_URL__` placeholders get replaced at build time. |

### Audio

| File | What's inside |
|---|---|
| **`audio.ts`** | One Web Audio graph with **buses** (sfx, voice, music, ambience) tied to the settings sliders. It covers clip playback, 3D positioning relative to the listener, meme lines (`say`) with cooldowns, voice lines (`voice`) in female or pitched-down male versions, **horns** per vehicle kind (clip or synthesized; trucks pick a random desi musical horn from `TRUCK_HORNS`), and **synthesized engines** with gears and throttle per vehicle kind. **Procedural title music** uses tabla bols, drones and Karplus-Strong plucked strings. There is also procedural city ambience (traffic and crowd levels), gunshot, clang and whoosh synthesis. |
| **`voiceLines.ts`** | `VOICE_LINES`: key → `{ hi, en }` text for every TTS line in `public/assets/voice/`. `BUMP_LINES` (said when you bump into someone) and `CHAT_LINES` (NPC-to-NPC chatter) are filtered from it by prefix. |

### Infrastructure

| File | What's inside |
|---|---|
| **`grid.ts`** | `ColliderGrid`: a uniform spatial grid over the ~5000 static colliders. Babylon's `pickWithRay` would test every mesh; this tests only nearby ones, which removed the main source of stutter (about 60 rays per frame). It is reached through the global `Grid.current`. |
| **`settings.ts`** | The `Settings` type (master/music/sfx/voice/ambience volume, mouse sensitivity, invert Y, shadows, post-FX), defaults, and load/save to the `sasta-gta-settings` key in `localStorage`. |
| **`analytics.ts`** | Injects the gtag script only if `VITE_GA_MEASUREMENT_ID` is set. `track(name, params)` sends events. Events used: `game_loaded`, `game_start`, `vehicle_enter`, `shop_purchase`, `cheat_used`, `wanted_level`, `player_death`, `kinnar_shagun`. |
| **`vite.config.ts`** | The custom `sasta-seo` plugin resolves the site URL (`VITE_SITE_URL`, then the Vercel production URL, then localhost), replaces `__SITE_URL__` in `index.html`, and emits `robots.txt` and `sitemap.xml` in the build. |

---

## 6. What gets saved in the browser (`localStorage`)

| Data | Where |
|---|---|
| Settings (volumes, sensitivity, graphics) | `settings.ts` → key `sasta-gta-settings` |
| Player look + owned items/upgrades | `look.ts` → `loadLook` / `saveLook` |

Money, position and wanted level are **not** saved. Each session starts fresh except for appearance and upgrades.

---

## 7. How the systems connect

```
                       main.ts (creates everything, owns the loop)
                                     │
                         builds the shared `world` object
                                     │
   ┌──────────┬──────────┬───────────┼───────────┬───────────┬──────────┐
 Player     NpcManager  TrafficMgr  Signals     Shops       Kinnar     Pickups
   │  ▲         │  ▲        │  ▲       ▲  │                                  
   │  └─hits────┘  └─rides/ ┘  └─red───┘  └─knocked → wanted.crime(1)
   │             runs over      lights
   ├─ uses: weapons.ts, wheel.ts, vehicles.ts (driving), characters.ts (rig)
   └─ crimes ──▶ world.wanted ──▶ NpcManager spawns cops/army, TrafficMgr spawns jeeps/heli
                                   │
            audio.ts / fx.ts / Hud  ◀── everyone reports sounds, blood, toasts through `world`
```

- **Wanted escalation**: player hits a civilian → `npcs.hit()` → `wanted.crime()` → NPC and traffic managers read `wanted.level` each frame to decide how many cops, jeeps, soldiers or helicopters to send. Cops that can see you reset the cool-down timer.
- **Pooling**: characters and vehicles are prewarmed during loading and reused (`giveBack`, `remove`) instead of being created mid-game. This avoids frame hitches from shader compiles and GLB instancing.
- **Performance tricks** (measured: ~41 → ~73 FPS on desktop at a fixed resolution, CPU per frame 24 → ~14 ms):
  - Collisions only test nearby colliders: `collideNear()` (grid.ts) sets Babylon's `surroundingMeshes` right before every `moveWithCollisions`. Babylon used to test each mover against all ~5000 meshes, which took a third of the CPU. Static colliders live in the grid; vehicle bodies are in `Grid.dynamic`. **Any new collidable mesh must be added to the grid** (or `Grid.dynamic` if it moves), or things will walk through it.
  - Invisible static colliders are left out of Babylon's per-frame "what to draw" loop (`scene.getActiveMeshCandidates` in main.ts) and their matrices are frozen.
  - Off-screen characters pause their animation clips.
  - The shadow map redraws every other frame (cascade matrices update with it).
  - Babylon is imported per module (`@babylonjs/core/Meshes/mesh`, …), never from the `@babylonjs/core` barrel, which halves the JS download. Implicit features are imported in `babylonFeatures.ts`.
  - Static mesh batching (`Batcher` in `town.ts`); the ground tiles also draw as one merged mesh.
  - The collider grid for raycasts.
  - No shadows from crowd NPCs or tiny pickups.
  - Per-character frustum and distance culling (130 m) in `CharacterLibrary`. Skinned meshes can't use Babylon's per-mesh culling, so hidden characters also skip skinning.
  - Instanced vehicles, props and chai pickups.
  - Adaptive quality in the main loop: render resolution drops when FPS is below 45 (28 on phones) and recovers above 57 (50 on phones), then crowd size adjusts.

---

## 8. Assets and tooling

**Pipeline:** `assets-src/` (originals) → `npm run assets:optimize` → `public/assets/` (what the game loads) → `npm run assets:upload` → Cloudflare R2.

- **`scripts/optimize-assets.mjs`** uses glTF-Transform on every `.glb`:
  - Shrinks textures to at most 512 px (1024 for characters and animals) and converts them to WebP.
  - Simplifies heavy vehicles and props to a triangle budget. Several Sketchfab cars were 70k–200k triangles.
  - Merges plain-colour materials into one palette texture and joins parts that share a material, which cuts draw calls (the police jeep went from 91 parts to 4).
  - Meshopt-compresses geometry and animation.
  - Leaves skinned and animated models (characters, cows, helicopter) structurally untouched, because the game finds their parts by node, bone and material name.

  Result: 173 MB → 21 MB. The meshopt decoder ships inside the site bundle (`src/assets.ts`).
- **`src/assets.ts`**: every loader goes through `asset(path)`. With `VITE_ASSET_BASE_URL` set (the R2 public URL plus prefix), models and sounds come from R2, and `vite.config.ts` removes them from `dist/` at build time.
- **`scripts/upload-r2.mjs`** uploads `public/assets` to `<bucket>/<R2_PREFIX>/assets/…` over R2's S3 API, skips files whose MD5 already matches, sets year-long immutable caching, and with `--cors` lets your site origin(s) fetch them. Credentials are read from `.env.local`.
- **`assets-src/CREDITS.md`** lists licences: Quaternius characters (CC0), Sketchfab vehicles (CC-BY, credit the authors), and so on. The meme sound clips are copyrighted, so they're fine for a private build but should be replaced before publishing widely.
- **`asset-review/`** is a dev page (`/asset-review/` on the dev server) for previewing candidate models and sounds, giving each a 👍 or 👎, and exporting the picks as JSON.
- **`scripts/download-sketchfab.mjs`** and **`download-vehicles.mjs`** fetch models into `assets-src/`. Run `npm run assets:optimize` afterwards.

---

## 9. Where to start for common changes

| I want to… | Look at |
|---|---|
| Add a cheat code | `cheatList` in `src/main.ts` |
| Add or tune a weapon | `WEAPONS` and `HOLDS` in `src/weapons.ts`, the mesh in `buildWeaponMesh` |
| Add a vehicle type | `VehicleKind`, `SPECS` and `REAL` in `src/vehicles.ts`, horn and engine params in `src/audio.ts` |
| Change the map or town layout | constants and `buildTown` in `src/world/town.ts` |
| Add a shop item | `tabs()` in `src/shops.ts` (looks: `HAIRSTYLES`, `TOPS` and others in `src/look.ts`) |
| Change police and army behaviour | `NpcManager.think` and `spawnPolice` in `src/npc.ts`, `spawnPoliceCar` and `updateGunship` in `src/traffic.ts`, `Wanted` in `src/world.ts` |
| Add a voice line | add the mp3 to `assets-src/voice/`, run `npm run assets:optimize`, and add the entry to `VOICE_LINES` in `src/voiceLines.ts` |
| Add a sound clip | add the mp3 to `assets-src/sfx/`, run `npm run assets:optimize`, and add the name to `CLIPS` in `src/audio.ts` |
| Add or replace a model | drop the GLB in `assets-src/`, run `npm run assets:optimize` (then `npm run assets:upload` for production) |
| Change HUD or menus | DOM in `index.html`, logic in `src/ui.ts`, styling in `src/style.css` |
| Add a setting | `Settings` and `DEFAULTS` in `src/settings.ts`, the slider in `PauseMenu` (`src/ui.ts`), apply it in `main.ts` |
| Debug in the browser | open the console and inspect `window.__game` (player, npcs, traffic, wanted, audio…) |
