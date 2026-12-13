# Flying Lap

[Pacific](https://motorsports-sim.pages.dev/) · [Grand Prix](https://motorsports-sim.pages.dev/?palette=grand-prix) · [Club Green](https://motorsports-sim.pages.dev/?palette=club-green)

**Flying Lap Simulator** is an interactive circuit viewer for motorsports simulations. Choose from all 24 rounds of the 2027 calendar. The site remembers the last circuit on this device. A track link takes priority and new visitors start at round one. Four quasi-steady simulations and a [transient suspension and tire model](https://motorsports-sim.pages.dev/?view=garage&model=transient) provide a variable-speed lap, including combined tire forces and optional downforce. In the Garage, select a subsystem, adjust a slider and check the values the optimizer may vary. Compare the fastest evaluated setup, then apply or export it. These are illustrative predictions. Read the [engineering plan, sources and 2027 rules coverage](docs/engine.md).

[Garage → Engine](https://motorsports-sim.pages.dev/?view=garage&system=engine) lets you optimize throttle pickup, shift targets, braking and electrical deployment. In Base design, include gearing and the engine torque curve. Scrub the input traces or export a lap. See the [powertrain assumptions](docs/powertrain.md).

[Garage → Aero](https://motorsports-sim.pages.dev/?view=garage&system=aero&model=transient&aero=map) switches between Basic and an illustrative [aero map](docs/aero.md). Scrub the lap to see how ride height, pitch and roll affect downforce, balance and drag.

## Race pace

The dated time next to **Sim lap** is the median flying lap from the most recent Grand Prix at that circuit. Click it for the difference from the simulation and the number of laps retained. [Compare by distance](https://motorsports-sim.pages.dev/?view=compare&plot=time) overlays a separate sample of filtered race telemetry. [Reference data and limitations](docs/race-data.md) explains how the medians, sample years and timing origins differ. Curbs, runoff, surface markings and barriers are illustrative.

## Season studies

Use [Garage](https://motorsports-sim.pages.dev/?view=garage) to edit the shared **Base design** or adjust the current **Track setup** within [bounded ranges](docs/engine.md#baseline-and-track-setup). [Season](https://motorsports-sim.pages.dev/?view=season) searches one setup per circuit, holding that design fixed. Review the time and edits for each venue before applying the set in this tab. Expand **Scoring & track weights** to rescore the study, or export the results. See [how objectives and weights affect design selection](docs/objectives.md).

[Compare](https://motorsports-sim.pages.dev/?view=compare) starts all five models together on one race clock. The numbered dots match the table. In Time and Gaps, hover over the plot or tap it to inspect every visible trace at one distance. The R marker identifies the race sample. Hover a model name or focus its button to isolate its trace visually. See the [24-circuit timing-line audit](docs/timing-lines.md). Hover a row or marker to read its gap and lap time. Click a model name to hide or show it. Red trails indicate braking and green trails indicate acceleration. Scrub elapsed time, or click the circuit to move the selected model there. Use **Time** or **Gaps** to compare laps at a common distance. The [3D transient replay](https://motorsports-sim.pages.dev/?view=garage&model=transient) shows ride height, body roll, pitch and steering.

## Vehicle validation

[Inspect the Monaco hairpin](https://motorsports-sim.pages.dev/?track=monaco&model=transient&at=1222). Expand **Lap checks** in Garage for steering, grip, ride height and tire-force tracking. See the [test progression and results](docs/validation.md). Run `npm run validate` for all tests and the 336-lap calendar audit.

## Run locally

Serve the static files with `python3 -m http.server 8000 --directory public`. Open [Pacific](http://localhost:8000/) (default), [Grand Prix](http://localhost:8000/?palette=grand-prix) or [Club Green](http://localhost:8000/?palette=club-green). Use the swatches to switch colors without resetting playback. The space bar toggles playback when the page has focus. The distance slider accepts arrow keys. Reduced motion starts the lap paused.

## Design and checks

- Follow the [brand guide](docs/brand.md) and [design skill](.agents/skills/motorsports-brand/SKILL.md). [Brand CSS](public/brand.css) defines the type and palettes.
- Run `node --test` with Node 20 or later to check colors, route closure and lap timing.
- Run `npm ci` then `node tools/previews.mjs` to build three offline HTML files in `previews/`. Each includes its fonts, track geometry and licenses.

## Cloudflare Pages

Serve only `public/`. There is no build step. For direct upload, select the personal Cloudflare account by setting `CLOUDFLARE_ACCOUNT_ID` in your shell. Confirm the account with `npx wrangler whoami`. Publish to the existing Pages project with `npx wrangler pages deploy public --project-name motorsports-sim --branch main`.

## 3D garage

[Orbit the car](https://motorsports-sim.pages.dev/?view=garage) or open the [chase camera](https://motorsports-sim.pages.dev/?view=garage&camera=chase). WebGL 2 is needed for 3D only. The generated renderer is committed so Pages can serve static files directly. After changing `src/car.mjs` or `src/ribbon.mjs`, run `npm ci` and `npm run build` to regenerate `public/car.mjs`. Three.js is distributed under its [MIT license](public/THREE-LICENSE.txt).

## Racing line

The [main view](https://motorsports-sim.pages.dev/) follows the selected car across the estimated track width. Use **Next apex** to pause at a clipping point. The Garage uses the same racing line. The [model notes](docs/engine.md#racing-line-and-main-camera) explain the width estimates and search. Hover, focus or tap the question mark by a setup control for its definition.
