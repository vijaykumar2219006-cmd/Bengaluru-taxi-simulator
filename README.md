# Bengaluru Taxi Simulator — v2 (rebuild)

A browser-based open-world taxi driving game set in Bengaluru. Rebuilt from the
original single HTML file into a modern Vite + Three.js project so we can push
visual quality, physics and content without hitting a ceiling.

## Run

```sh
npm install
npm run dev      # http://localhost:5173
npm run build    # production bundle in dist/
npm run preview
```

## Structure

```
index.html          markup + HUD
public/assets/      PBR textures + HDR environment (CC0, Poly Haven)
public/sw.js        offline service worker (production only)
public/manifest.webmanifest + assets/icon*.svg
src/
  main.js           entry point + service-worker registration
  style.css         all UI styling
  engine.js         renderer, post-processing, quality tiers, mobile detection
  assets.js         PBR texture / HDR loaders (KTX2-ready pipeline)
  game.js           world, vehicles, traffic, career loop, driving physics
```

## Rendering

- Three.js r187, ACES filmic tone mapping, sRGB colour management
- **Real HDR environment**: 1k Poly Haven puresky HDR, PMREM-prefiltered for
  reflections on car paint and glass; intensity drops at night / in bad weather
- **PBR ground**: photographic asphalt + concrete pavers with diffuse, normal
  and ARM (AO/roughness/metalness) maps, wet-road roughness override in rain
- Post-processing: bloom (high tier), tone map/output pass, SMAA
- Quality tiers (`Low / Medium / High`) plus automatic FPS fallback:
  - Low — direct render, pixel ratio 1, no post FX
  - Medium — SMAA + shadows, pixel ratio ≤1.5 (mobile default)
  - High — bloom + SMAA, 2048 shadows, pixel ratio ≤2 (desktop default)

## Cockpit camera (press V until "Cockpit camera")

- Driver sits right-hand side, eye at seat height with a subtle look-ahead; the
  chase HUD speed/limit duplicates are hidden so the in-car dash reads clearly
- **Full instrument cluster** (512×256 live canvas): analogue speed + tach with
  redline, digital speed, gear (D1…/R), speed-limit sign, indicator lamps,
  fuel % and engine temperature bars, odometer, clock and warning lamps
  (low fuel / car damage / cruise)
- **Centre infotainment screen** (448×256 live canvas): clock, weather + day/night,
  current road name, turn-by-turn arrow + street + distance, estimated fare or
  live meter, wallet balance, trip stage/patience, average rating and trip count
- **Clear forward view**: dash top lowered and the eye moved back/up so the road
  and junction markings stay visible instead of the bonnet
- Clean 3-spoke leather wheel with a chrome hub and stitch line, dash hood, vents,
  knobs and a shift lever (hands are intentionally left out — no floating blobs)
- Reflective rear-view mirror with a frame (no extra scene render — cheap on phones)
- Slimmer A-pillars so the cockpit view of the road is less obstructed
- Gear lever and indicator/wiper stalks added to the cockpit
- Wheel-arch recesses added to the taxi body

## Road markings & footpaths

- The road texture no longer bakes continuous white kerb lines, which used to run
  straight through traffic-signal junctions
- The old flat white edge stripes are gone entirely — the road edge is now given by
  a **raised paved footpath** (14 cm above the asphalt), clipped before every
  junction mouth
- The vertical kerb/skirt faces that used to catch the sun and read as glowing
  white lines have been removed; the footpath is now just the raised slab
- Raised discs that used to sit above the road at bends were removed; they showed up
  as bright plates once the ground was lifted
- Junction mouths are filled with road-coloured asphalt discs so no ground shows
  through the gaps between approach strips at traffic-signal intersections
- Lane dashes, stop bars and zebra stripes use a matte lambert paint instead of an
  unlit basic material, so they read as paint and stop blooming into a white glow
- Stop bars span the full widened approach, zebra crossings stay inside the
  carriageway, and pedestrians stand on the kerb rather than sinking into it

## Start screen & profile

- The game opens directly on the menu — no splash screen, preview image or login
- **Profile page**: avatar, driver tier, rating, trips, wallet, odometer,
  challenge progress, taxi finish/horn, upgrade levels and recent trip history
- Driver name is editable from the profile page; progress is migrated to the new
  local save key, so renaming never loses data
- Progress is saved automatically every 15 s while driving, when pausing, at the
  end of each trip and when the page closes
- Graphics quality and sound on/off are remembered across reloads
- The menu doubles as the pause screen and shows a "Game paused" state

## Phones & touch

- Portrait layout keeps the HUD readable from 320 px up: compact stat panel and
  minimap, the road-name chip moves under the left panel, and the speed cluster
  is raised above the on-screen pads so nothing overlaps
- Touch pads appear only on coarse-pointer devices — steering on the left,
  horn/brake/gas on the right, with the gas pedal enlarged and highlighted
- Landscape phones use a short-screen layout with compact pads; all sizes were
  checked for overlap at 320×568, 360×640, 390×844, 568×320, 640×360 and 844×390
- The menu and profile scroll instead of clipping on short screens, and
  `safe-area-inset` keeps controls clear of notches and home bars
- Touch input is pointer-event based (works on iOS/Android) and the pads never
  block the speed gauges; auto-quality starts at Medium on phones and steps down
  when frame rate drops

## Install & offline

- `npm run build` also emits a web app manifest, SVG icons and a service worker
- The service worker is registered in production builds only (`vite preview` or a
  static host); `npm run dev` is untouched
- First visit caches the app shell, JS/CSS, textures and HDR; after that the game
  launches with the server stopped or the device offline
- On Android/Chrome and desktop Chrome/Edge the browser offers "Install app";
  iOS can use Share → Add to Home Screen
- Navigation is network-first (so a redeploy is picked up); hashed assets are
  cache-first. Bump `CACHE = 'bts-vN'` in `public/sw.js` when shipping a build
  that must invalidate old assets

## Building finish

- Buildings now carry procedural detail: AC units on facades, rooftop water tanks
  and advertising hoardings with support poles (all instanced for performance)
- Three height classes with window textures, tinted facades, roof slabs
- Tree canopies use low-poly icosahedron blobs with reduced density and polygon
  count for a good balance of volume and performance

## Vehicle finish

- MPV shell in clearcoated white livery with black rubber window seals, B-pillars
  and screen frames, chrome beltline, door handles, roof rails and arch lips
- Front end: slatted grille, **recessed glass headlamps** that sit flush in the nose
  (they no longer stick out past the bumper or float over the bonnet), indicators,
  fog lamps, skid plate and number plate; rear: LED strip, reflectors, plate and
  chrome exhaust. Headlamps ignite at night/rain instead of glowing white in daylight
- Taxi roof board plus door decals, mud flaps, antenna and mirror glasses
- Body paint exposed to a calibrated sun/hemisphere mix (bloom threshold raised)
  so a white taxi keeps its panel shading instead of clipping to a glow

## Economy / gameplay tuning (this pass)

- Fares: base ₹60 + ₹22/km, surge multipliers, larger tips (₹25 / ₹45 rush)
- **Clean-drive bonus**: ₹50 for a 4.8★+ trip with no damage and on time
- Rating is more forgiving: damage weight halved, violation/late penalties reduced
- Fines rebalanced: camera ₹150, rash driving ₹250, red light ₹60,
  pedestrian ₹100, wreck ₹100, emergency fuel ₹80
- Passenger patience increased (60s + distance), booking list shows ETA
- Fuel stations increased from 4 to 8 across the map; refuel cheaper (₹6/s)

## Asset credits

All assets are CC0 from [Poly Haven](https://polyhaven.com):
- Textures: `asphalt_02`, `concrete_pavers_02`
- HDRI: `kloofendal_43d_clear_puresky`

## Next steps

1. **Buildings** — procedural facade overhaul (balconies, AC units, shopfronts,
   weathering) + rooftop props (water tanks, parapets, hoardings). Cheap and
   high-impact; no asset budget.
2. **Trees** — Poly Haven scans are 50–200 MB, too heavy for mobile: render one
   scan into billboard impostors / LOD atlas and instance those.
3. **Vehicles** — source CC0 GLTF cars, bake LODs, swap the procedural taxi and
   the top traffic types.
4. **Lighting** — cascaded shadow maps, contact shadows, light pollution at night.
5. **Physics** — Rapier + raycast suspension, tyre slip curves, weight transfer.
6. **Audio** — 3D positional engine / horn / city ambience.
7. **Accessibility & input** — key remapping, gamepad support, colourblind-safe HUD.
   (PWA install/offline is now done.)
