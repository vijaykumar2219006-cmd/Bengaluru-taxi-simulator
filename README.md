# Bengaluru Taxi Simulator

A browser-based open-world taxi driving game set in Bengaluru. Built with
**Vite + Three.js**, it runs on phones, laptops and desktops, needs no accounts
and plays offline after the first load.

- **Free Drive** — explore the district at your own pace
- **Taxi Career** — accept bookings, pick up passengers, drive them to their
  destination and get paid, rated and tipped
- **Garage** — upgrades, paint and horns
- **Profile** — driver name, tier, rating, wallet, odometer and trip history

Everything is generated at runtime from code and CC0 assets — no external CDN,
no API keys, no build-time asset pipeline.

---

## Requirements

- **Node.js 20.19+** (or 22.12+) and npm
- A modern browser with WebGL2

## Quick start

```sh
npm install
npm run dev        # http://localhost:5173
```

`npm run dev` binds to `0.0.0.0`, so you can also open the game on a phone on
the same Wi-Fi:

```sh
http://<your-laptop-IP>:5173
```

### Production / offline

```sh
npm run build      # static bundle in dist/
npm run preview    # serves dist/ locally
```

`dist/` is a self-contained PWA: copy it to any static host (or serve it with
`npm run preview`) and install it from the browser.

---

## Controls

| Action | Keyboard |
| --- | --- |
| Throttle / brake | `W` `S` or `↑` `↓` |
| Steer | `A` `D` or `←` `→` |
| Handbrake | `Space` |
| Horn | `H` |
| Camera (6 modes) | `V` — chase, cockpit, bonnet, top, front, orbit |
| Front view toggle | `F` |
| Indicators | `Q` / `E` |
| Hazards | `X` |
| Day / night | `N` |
| Weather | `U` |
| Cruise control | `Z`, adjust with `+` / `-` |
| Speed limiter | `L` |
| Full map | `K`, zoom with `G` |
| Garage | `B` |
| Trip history | `T` |
| Cancel booking | `C` |
| New bookings | `R` |
| Accept booking 1–3 | `1` `2` `3` |
| Quality cycle | `O` |
| Pause / menu | `M` or `Esc` |

On touch devices, on-screen pads appear automatically: steering on the left,
horn / brake / gas on the right, with the gas pedal enlarged. The **P** button in
the top-left panel toggles the handbrake, **☰** opens the menu, **CAM** on the
minimap cycles the six camera views, and the menu has Clear / Rain / Fog and
day / night buttons.

The menu also carries the settings: **volume**, **steering feel** (Comfort /
Normal / Sharp), **vibration**, graphics quality and sound. Volume, steering,
vibration, quality and mute are remembered per device.

---

## Project structure

```
index.html              markup, menu, HUD and touch controls
public/
  assets/               PBR textures + HDR environment (CC0, Poly Haven)
  sw.js                 offline service worker (production only)
  manifest.webmanifest  installable web app metadata
src/
  main.js               entry point + service-worker registration
  style.css             all UI styling and responsive breakpoints
  engine.js             renderer, post-processing, quality tiers, mobile detection
  assets.js             PBR texture / HDR loaders (KTX2-ready pipeline)
  game.js               world, roads, vehicles, traffic, career loop, physics
```

---

## Rendering & performance

- Three.js r187, ACES filmic tone mapping, sRGB colour management
- **Real HDR environment** — 1k Poly Haven puresky HDR, PMREM-prefiltered for
  reflections on paint and glass; intensity drops at night and in bad weather
- **PBR ground** — photographic asphalt and concrete pavers with diffuse,
  normal and ARM (AO / roughness / metalness) maps; wet-road roughness in rain
- Post-processing: bloom (High), tone map / output pass, SMAA
- Quality tiers plus an automatic FPS fallback:

| Tier | Render path | Pixel ratio | Shadows |
| --- | --- | --- | --- |
| Low | direct render, no post FX | 1.0 | off |
| Medium | SMAA + shadows | ≤ 1.5 | 1024 |
| High | bloom + SMAA | ≤ 2.0 | 2048 |

Phones start at Medium and step down automatically if the frame rate drops; if
the lowest tier is still slow, the render resolution is reduced in small steps
before anything else. Buildings, traffic, trees and street furniture are
instanced to keep draw calls low on integrated GPUs.

---

## Junction & footpath geometry

The road network is generated from a hand-authored graph. Footpaths are raised
paved slabs (14 cm kerb) on both sides of every road:

- Each footpath side is clipped only where an adjacent road's asphalt actually
  crosses it — not at a fixed junction radius, which used to cut 30 m+ out of
  straight roads and leave bare ground.
- Junction corners are filled with polygons that follow **both kerbs to the
  point where they meet**, so a fill can never cross the asphalt or leave a gap,
  even where two roads meet at a shallow angle.
- The junction mouth is covered by the **convex hull of the approach road ends**
  instead of a large road-coloured disc, and the same patch is generated for
  **every joint** — including two-road corners and width changes — so bends no
  longer leave a wedge of bare ground between ribbons.
- Lane dashes, stop bars and zebra stripes use matte paint, so they read as paint
  rather than glowing white lines.

---

## World & map

The map is a half-scale, stylised Bengaluru laid out around MG Road / Brigade
Road (x runs east, z runs south):

- **Central grid** — MG Road, Brigade Road, Residency Road, Kasturba Road,
  Cubbon Park, Richmond Road, Commercial Street and Hosur Road.
- **West** — Kempegowda Road to Majestic, then Avenue Road to KR Market.
- **South** — Hosur Road through Koramangala to Silk Board.
- **East** — Old Madras Road through Indiranagar to Baiyappanahalli.
- **North** — Bellary Road through **Hebbal** and **Yelahanka** to Kempegowda
  Airport; the **Outer Ring Road** links Hebbal to Baiyappanahalli.
- Hebbal and Yelahanka are bookable landmarks directly on the airport run and
  are connected to both Majestic and Baiyappanahalli.
- Street frontage is generated along every road, with extra set-back blocks
  filling the Majestic, Hebbal, Yelahanka and airport corridors so the city
  reads continuously. Infill blocks keep at least 6 m clear of the footpath
  edge, and the airport has a signed terminal, forecourt, taxi rank, control
  tower, apron and runway.
- A **backdrop tree belt** plants canopy behind the frontage and fills the open
  lots between set-back blocks, so gaps between buildings do not reveal bare
  ground.
- **UB City** is a granite-and-glass retail podium with three stepped towers,
  lit crowns and a canopied entrance on Vittal Mallya Road. A sandstone-and-glass
  government office anchors the Ambedkar Veedhi / Kempegowda Road corner beside
  the Vidhana Soudha lawns.
- Traffic cruises at 30–75 km/h depending on the vehicle and road width, gives
  way at junctions, and pulls around stopped vehicles instead of crawling. Each
  car picks its next edge on approach, brakes for the angle (sharp turns slow to
  ~22 km/h, gentle merges keep ~43 km/h) and follows a capped yaw rate through
  the junction instead of pivoting in place.

---

## Start screen, profiles & saving

- A first visit opens on a cinematic **Preview** page — the game name over a
  real in-engine render of the taxi on Kempegowda Road with Vidhana Soudha in
  the background — with **Play now**, **Free drive** and **Skip to menu**.
  After that the game opens directly on the menu; the menu's **Preview** button
  reopens it. The app icon is cropped from the same render. No login or account
  is involved.
- Progress is stored locally per browser (`bts_u_<name>`, or `bts_guest`); no
  account or server is involved. A legacy `bts` save is migrated automatically.
- The **Profile** page shows avatar, tier, rating, trips, wallet, odometer,
  challenge progress, taxi finish / horn, upgrades and recent trip history.
- The driver name is editable from the profile page; renaming migrates the save
  instead of losing it.
- Progress saves automatically while driving, on pause, after each trip and when
  the page closes. Graphics quality and sound are remembered across reloads.
- The menu doubles as the pause screen and shows a "Game paused" state.

---

## Career & economy

- Fares: base ₹60 + ₹22/km after the first 1.5 km, with surge multipliers and
  larger tips (₹25, or ₹45 on rush bookings)
- **Priority bookings** pay 30% more but leave less time to reach the pickup
- **Daily goal**: five completed trips in a day pay a ₹500 bonus, and the first
  trip of the day pays an extra ₹100
- **Streak**: consecutive days with at least one trip are tracked and shown on
  the menu and profile
- Airport runs appear regularly — mostly drop-offs at Kempegowda Airport, with
  the occasional airport pickup for a long ride back into the city
- **Clean-drive bonus**: ₹50 for a 4.8★+ trip delivered on time
- Passenger patience depends on pickup distance; bookings show distance and ETA
- Fines: camera ₹150, rash driving ₹250, red light ₹60, pedestrian ₹100,
  wreck ₹100, emergency fuel ₹80
- Eight fuel stations across the map; refuelling costs ₹6/s
- Ratings feed driver tiers: Rookie → Trusted → Pro → Elite

---

## Driving model

- Throttle is smoothed, so the taxi pulls away progressively instead of snapping
  to full power; releasing it coasts with engine braking
- Brakes are progressive and stronger at low speed, and reverse is a separate
  gear with its own steering behaviour
- Steering is speed-sensitive with a grip-limited yaw rate; the menu's Comfort /
  Normal / Sharp setting scales steering input
- Rain reduces grip, adds power loss and wets the road surface; the handbrake
  breaks traction for drifts
- Headlights are the lamp housings and beam glow only; no projected pool plane
  is drawn on the road

---

## Phones & touch

- Portrait layout stays readable from 320 px up: compact stat panel and minimap,
  road-name chip under the left panel, speed cluster above the touch pads
- Touch pads appear only on coarse-pointer devices and never block the gauges
- Landscape phones use a short-screen layout with compact pads
- Booking requests dock to the left under the stats panel on phones, so they
  never sit under the touch pads; the list is compact and scrolls on very short
  screens
- A ☰ button in the stats panel opens the pause menu, and the trip summary is
  tap-to-dismiss on phones
- **P** next to ☰ is a handbrake toggle; **CAM** on the minimap cycles the six
  camera views; weather (clear / rain / fog) and day / night are in the pause
  menu, so every keyboard control is reachable on a phone
- **Vibration** on collisions, bookings and trip completion (switch it off in
  the menu)
- Steering feel can be set to Comfort / Normal / Sharp for different handsets
- Toasts, rash-driving warnings and the trip summary use a compact phone layout,
  so they never cover the whole screen
- On phones the game asks you to rotate to landscape and locks the orientation
  where the browser allows it; **Continue in portrait** keeps the portrait
  layout available
- Checked for overlap at 320×568, 360×640, 390×844, 568×320, 640×360 and 844×390
- Menu and profile scroll on short screens; `safe-area-inset` keeps controls
  clear of notches and home bars

---

## Install & offline

- `npm run build` emits the manifest, SVG icons and a service worker.
- The service worker is registered in production builds only; `npm run dev` is
  untouched.
- First visit caches the app shell, JS/CSS, textures and HDR, so later launches
  work with the server stopped or the device offline.
- Chrome/Edge (Android and desktop) offer "Install app"; on iOS use
  Share → Add to Home Screen.
- Navigation is network-first so redeploys are picked up; hashed assets are
  cache-first. Bump `CACHE = 'bts-vN'` in `public/sw.js` when a build must
  invalidate old assets.

---

## GitHub

The project is published at
<https://github.com/vijaykumar2219006-cmd/Bengaluru-taxi-simulator> on the
`main` branch. Day-to-day:

```sh
git add .
git commit -m "describe the change"
git push
```

To set it up on another machine:

```sh
git clone https://github.com/vijaykumar2219006-cmd/Bengaluru-taxi-simulator.git
cd Bengaluru-taxi-simulator
npm install
npm run dev
```

`node_modules/` and `dist/` are git-ignored; only source and assets (~6 MB) are
tracked.

---

## Development notes

- `window.__qa` is a dev-only inspection hook (`import.meta.env.DEV`), used for
  automated checks of trips, fares and saves. It is stripped from production
  builds.
- No runtime dependencies other than Three.js; no analytics, network calls or
  third-party scripts at runtime.

---

## Asset credits

All assets are CC0 from [Poly Haven](https://polyhaven.com):

- Textures: `asphalt_02`, `concrete_pavers_02`
- HDRI: `kloofendal_43d_clear_puresky`

---

## Roadmap

1. **Buildings** — balconies, shopfronts, weathering and rooftop props
2. **Trees** — bake Poly Haven scans into billboard impostors / LODs
3. **Vehicles** — CC0 GLTF cars with baked LODs for the taxi and traffic
4. **Lighting** — cascaded shadow maps, contact shadows, night light pollution
5. **Physics** — Rapier + raycast suspension, tyre slip curves, weight transfer
6. **Audio** — 3D positional city ambience and engine load samples
7. **Accessibility & input** — key remapping, gamepad support, colourblind-safe HUD
