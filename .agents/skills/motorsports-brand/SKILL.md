---
name: motorsports-brand
description: Design or review Motorsports Sim circuit views, brand colorways, playback controls and track illustrations in this repository.
---

# Motorsports Sim

Read `docs/brand.md` from the repository root and use `public/brand.css` as the color and type source. The circuit should be legible at a glance, even with playback paused. Keep the title and local illustration in the spaces left by the track. Give each circuit its own composition.

For another venue, check the provenance and direction of the centerline, start position, crossings and printed distance. Keep coordinates and any applicable license together. Drive the graphic, progress bar and distance from one measure of lap progress. Preserve the distinction between a demo path and measured or simulated telemetry.

Run `node --test` in the root. Inspect the actual page at phone, laptop and wide sizes, including both reduced motion and normal playback. Check each colorway, the car at the crossover, wraparound, keyboard controls and touch seeking. Only include the files in `public/` when packaging the site.
