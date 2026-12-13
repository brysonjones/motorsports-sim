# Flying Lap

Use **Flying Lap** for the wordmark and **Flying Lap Simulator** for the full product name in page titles, link previews and descriptive labels. Keep the wordmark on one line.

**Visual thesis.** A circuit map should feel like a limited-ink race poster with the precision of a trackside instrument.

**Content.** Give the circuit silhouette the largest area. Identify the venue, country and course dimensions together. Use the same title, country, lap distance and round treatment across all venues. Keep flags, landmarks and circuit silhouettes out of the shared identity. The playback strip is the only action area below the map.

**Motion.** One dot follows distance along the route. A short trailing stroke shows its direction. Seeking moves the dot and its distance readout together. Stop automatic motion when reduced motion is requested.

## What informed the design

We reviewed 424 distinct image URLs from the [Blipshift storefront](https://www.blipshift.com/), its collections, [Motoring Coffee](https://www.motoring.coffee/) and the [linked shop](https://themotoringclub.com/shop). The review covered the homepages and linked collection grids available during development. Archive and individual product galleries may contain additional material.

- [Wall art](https://www.blipshift.com/collections/wall-art) and [apparel](https://www.blipshift.com/collections/garage) often isolate a recognizable silhouette with a few flat colors. Give that role to real track geometry. Keep the line weight substantial and use a paper-colored separation at the bridge.
- [Patches](https://www.blipshift.com/collections/patches) and [stickers](https://www.blipshift.com/collections/stickers) make economical use of slanted lettering, checks and stripes. Use one compact, original mark that still works in a browser tab.
- Motoring Coffee pairs warm materials and heavy lettering with small, playful line drawings. Use an uncoated paper texture, generous empty space. Draw original graphics. Keep the research imagery out of the site.

## Type and graphic rules

Use Archivo italic at 900 for venue names and the wordmark. Set the venue in tight capitals. Use IBM Plex Mono Medium for controls, distances and short labels. Give figures stable widths as the distance changes. Both faces are served locally.

Use three roles. Paper fills the field and separates overlapping shapes. Ink carries text, track and controls. Accent identifies motion and small pieces of the identity. Avoid small accent text. Use ink on paper for labels and an outline around moving marks. Neutral lines and landscape details use tints of ink against paper.

| Colorway | Paper | Ink | Accent |
| --- | --- | --- | --- |
| Grand Prix | `#F7F3E8` | `#17232D` | `#F0442B` |
| Club Green | `#0E392F` | `#FFF5DA` | `#E0F247` |
| Pacific | `#D6EAF4` | `#153981` | `#FF641C` |

Pacific is the primary palette. Use pale sky blue for the page, dark cobalt for the circuit and tangerine for the moving dot and checkered mark. Grand Prix and Club Green are alternate themes.

Use the palette switcher to compare the same view at the same point on a lap. Verify normal text at 4.5 to 1 or better and control outlines at 3 to 1 or better. Use the compact checkered mark in the wordmark and favicon. Rotate venues across demos to represent the calendar.

## Circuit data

Use the active [calendar entry](../public/data/calendar.json) for every track label and map. Use familiar circuit names from the [2027 calendar](https://travel.grandprix.com.au/blog/dates-officially-released), shortened where common in F1 coverage. Examples include Red Bull Ring, COTA, Spa and Interlagos. Keep the existing city-based URL keys stable for saved setups and shared links. Keep track-specific features such as crossings local to their map. See [sources and licenses](../public/data/SOURCES.txt).

## Simulation workspace

Keep the track poster as the first view. Use a narrow instrument strip to select the model and read speed and lap time. The garage gives the car the main field and reserves a side column for the active subsystem. Scrubbing coordinates the dot, speed trace and car pose. Orbiting the car reveals its geometry. A comparison keeps the starting setup visible until the user applies a candidate.
