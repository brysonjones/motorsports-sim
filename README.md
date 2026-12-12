# Motorsports Sim

[Pacific](https://motorsports-sim.pages.dev/) · [Grand Prix](https://motorsports-sim.pages.dev/?palette=grand-prix) · [Club Green](https://motorsports-sim.pages.dev/?palette=club-green)

An interactive circuit viewer for motorsports simulations. The first prototype traces Suzuka's Grand Prix layout with a single dot. Four quasi-steady simulations and a [transient suspension and tire model](https://motorsports-sim.pages.dev/?view=garage&model=transient) provide a variable-speed lap, including combined tire forces and optional downforce. In the Garage, select a subsystem, adjust a slider and check the values the optimizer may vary. Compare the fastest evaluated setup, then apply or export it. These are illustrative predictions. Read the [engineering plan, sources and 2027 rules coverage](docs/engine.md).

## Run locally

Serve the static files with `python3 -m http.server 8000 --directory public`. Open [Pacific](http://localhost:8000/) (default), [Grand Prix](http://localhost:8000/?palette=grand-prix) or [Club Green](http://localhost:8000/?palette=club-green). Use the swatches to switch colors without resetting playback. The space bar toggles playback when the page has focus. The distance slider accepts arrow keys. Reduced motion starts the lap paused.

## Design and checks

- Follow the [brand guide](docs/brand.md) and [design skill](.agents/skills/motorsports-brand/SKILL.md). [Brand CSS](public/brand.css) defines the type and palettes.
- Run `node --test` with Node 20 or later to check colors, route closure and lap timing.
- Run `node tools/previews.mjs` to build three offline HTML files in `previews/`. Each includes its fonts, track geometry and licenses.

## Cloudflare Pages

Serve only `public/`. There is no build step. For direct upload, select the personal Cloudflare account by setting `CLOUDFLARE_ACCOUNT_ID` in your shell. Confirm the account with `npx wrangler whoami`. Publish to the existing Pages project with `npx wrangler pages deploy public --project-name motorsports-sim --branch main`.

## 3D garage

[Orbit the car](https://motorsports-sim.pages.dev/?view=garage) or open the [chase camera](https://motorsports-sim.pages.dev/?view=garage&camera=chase). WebGL 2 is needed for 3D only. The generated renderer is committed so Pages can serve static files directly. After changing `src/car.mjs` or `src/ribbon.mjs`, run `npm ci` and `npm run build` to regenerate `public/car.mjs`. Three.js is distributed under its [MIT license](public/THREE-LICENSE.txt).

## Racing line

The [main view](https://motorsports-sim.pages.dev/) follows the selected car across the estimated track width. Use **Next apex** to pause at a clipping point, or switch to [Centerline](https://motorsports-sim.pages.dev/?line=center) to compare the same car on the reference route. The garage uses the selected route mode. The [model notes](docs/engine.md#racing-line-and-main-camera) explain the width estimates and search. Hover, focus or tap the question mark by a setup control for its definition.
