# Flying-lap timing lines

The checkered stripe marks the estimated control line where a timed lap begins and ends. The location of the standing race start may differ. See the FIA's [Suzuka circuit map](https://www.fia.com/system/files/decision-document/2026_japanese_grand_prix_-_competition_notes_-_circuit_map_pit_lane_drawing_emergency_exits_map_battery_containment_area_and_red_zone.pdf#page=2) for an example. The simulator has no standing starts.

Previously every car started at the first vertex of the source map. The new origin moves the clock, vehicle position, finish stripe, replay, plots and CSV together. The solver retains the original physical corners, widths, boost zones and optimization windows. A closed flying lap should take the same time regardless of where the stopwatch starts. Across the 336 reference runs, no total changed by more than 0.1 ms.

## Independent position evidence

The [registration script](../tools/timing-lines.py) uses race laps 11–14. For newer sessions it selects the driver whose lap durations are closest in aggregate to the pooled median over that window. For 2021 it uses car 77 and the archived timing and position streams. It clips XY samples at each lap boundary, interpolates crossing positions, and resamples the centered closed shapes to 4,096 distance stations. Complex circular correlation finds the best rotation and shift against the map. The fit uses positions alone, without simulated speeds or lap times.

An accepted lap must agree with nominal distance to within 4% and stay below 25 m RMS shape error. The median shift of at least three accepted laps sets the line. The closest of 720 simulator stations becomes zero. The estimated shift in the table is positive when the source map began after the control line. Each link opens the relevant position feed. The two archives from 2021 are compressed.

| Circuit | Position season | Source start relative to line | Accepted laps | Lap estimates, m |
| --- | ---: | ---: | ---: | ---: |
| [Bahrain International](https://api.openf1.org/v1/location?session_key=10014&driver_number=16&date%3E=2025-04-13T15:20:16&date%3C=2025-04-13T15:26:56&csv=true) | 2025 | +110 m | 4 | 104 to 119 |
| [Jeddah Corniche](https://api.openf1.org/v1/location?session_key=10022&driver_number=12&date%3E=2025-04-20T17:22:41&date%3C=2025-04-20T17:29:04&csv=true) | 2025 | +14 m | 4 | 14 to 20 |
| [Albert Park](https://api.openf1.org/v1/location?session_key=11234&driver_number=87&date%3E=2026-03-08T04:17:58&date%3C=2026-03-08T04:24:48&csv=true) | 2026 | +2 m | 4 | 0 to 14 |
| [Suzuka](https://api.openf1.org/v1/location?session_key=11253&driver_number=3&date%3E=2026-03-29T05:30:06&date%3C=2026-03-29T05:36:33&csv=true) | 2026 | +200 m | 4 | 197 to 208 |
| [Shanghai](https://api.openf1.org/v1/location?session_key=11245&driver_number=6&date%3E=2026-03-15T07:21:40&date%3C=2026-03-15T07:30:03&csv=true) | 2026 | +382 m | 3 | 379 to 394 |
| [Miami](https://api.openf1.org/v1/location?session_key=11280&driver_number=77&date%3E=2026-05-03T17:23:52&date%3C=2026-05-03T17:31:02&csv=true) | 2026 | +110 m | 4 | 106 to 115 |
| [Gilles Villeneuve](https://api.openf1.org/v1/location?session_key=11291&driver_number=55&date%3E=2026-05-24T20:23:40&date%3C=2026-05-24T20:28:55&csv=true) | 2026 | -233 m | 4 | -234 to -231 |
| [Monaco](https://api.openf1.org/v1/location?session_key=9979&driver_number=1&date%3E=2025-05-25T13:17:47&date%3C=2025-05-25T13:23:01&csv=true) | 2025 | +858 m | 4 | 853 to 863 |
| [Portimão](https://livetiming-mirror.fastf1.dev/static/2021/2021-05-02_Portuguese_Grand_Prix/2021-05-02_Race/Position.z.jsonStream) | 2021 | +236 m | 4 | 236 to 237 |
| [Silverstone](https://api.openf1.org/v1/location?session_key=11326&driver_number=41&date%3E=2026-07-05T14:19:59&date%3C=2026-07-05T14:26:27&csv=true) | 2026 | +2816 m | 4 | 2810 to 2828 |
| [Red Bull Ring](https://api.openf1.org/v1/location?session_key=11315&driver_number=12&date%3E=2026-06-28T13:15:28&date%3C=2026-06-28T13:20:24&csv=true) | 2026 | -86 m | 4 | -94 to -78 |
| [Spa](https://api.openf1.org/v1/location?session_key=11334&driver_number=30&date%3E=2026-07-19T13:25:22&date%3C=2026-07-19T13:32:56&csv=true) | 2026 | +123 m | 4 | 123 to 125 |
| [Hungaroring](https://api.openf1.org/v1/location?session_key=9928&driver_number=27&date%3E=2025-08-03T13:17:29&date%3C=2025-08-03T13:23:02&csv=true) | 2025 | +252 m | 4 | 250 to 256 |
| [Monza](https://api.openf1.org/v1/location?session_key=11361&driver_number=22&date%3E=2026-09-06T13:53:03&date%3C=2026-09-06T13:58:54&csv=true) | 2026 | +260 m | 4 | 259 to 262 |
| [Madring](https://api.openf1.org/v1/location?session_key=11369&driver_number=1&date%3E=2026-09-13T13:20:40&date%3C=2026-09-13T13:27:22&csv=true) | 2026 | +234 m | 4 | 223 to 235 |
| [Baku](https://api.openf1.org/v1/location?session_key=11377&driver_number=87&date%3E=2026-09-26T11:22:16&date%3C=2026-09-26T11:29:36&csv=true) | 2026 | +95 m | 4 | 92 to 98 |
| [Istanbul Park](https://livetiming-mirror.fastf1.dev/static/2021/2021-10-10_Turkish_Grand_Prix/2021-10-10_Race/Position.z.jsonStream) | 2021 | +184 m | 4 | 184 to 186 |
| [Marina Bay](https://api.openf1.org/v1/location?session_key=11388&driver_number=27&date%3E=2026-10-11T12:20:43&date%3C=2026-10-11T12:27:24&csv=true) | 2026 | +93 m | 4 | 89 to 93 |
| [COTA](https://api.openf1.org/v1/location?session_key=11396&driver_number=1&date%3E=2026-10-25T20:20:57&date%3C=2026-10-25T20:27:48&csv=true) | 2026 | +290 m | 4 | 289 to 292 |
| [Hermanos Rodríguez](https://api.openf1.org/v1/location?session_key=11404&driver_number=27&date%3E=2026-11-01T20:18:06&date%3C=2026-11-01T20:23:39&csv=true) | 2026 | +28 m | 4 | 23 to 29 |
| [Interlagos](https://api.openf1.org/v1/location?session_key=11412&driver_number=3&date%3E=2026-11-08T17:18:04&date%3C=2026-11-08T17:23:55&csv=true) | 2026 | +20 m | 4 | 18 to 22 |
| [Las Vegas Strip](https://api.openf1.org/v1/location?session_key=11420&driver_number=87&date%3E=2026-11-22T04:20:34&date%3C=2026-11-22T04:27:14&csv=true) | 2026 | +133 m | 3 | 130 to 136 |
| [Lusail](https://api.openf1.org/v1/location?session_key=11428&driver_number=18&date%3E=2026-11-29T16:19:38&date%3C=2026-11-29T16:25:51&csv=true) | 2026 | +234 m | 4 | 231 to 239 |
| [Yas Marina](https://api.openf1.org/v1/location?session_key=11436&driver_number=44&date%3E=2026-12-06T13:18:51&date%3C=2026-12-06T13:24:56&csv=true) | 2026 | +103 m | 4 | 102 to 104 |

These are estimates from public data. The range shows repeatability on the sampled laps. It does not bound systematic errors in feed synchronization, track length, map geometry or changes between seasons. The 2026 Monaco position queries returned no usable samples and the Hungaroring's 2026 position stream failed the geometry check. Both use positions from the prior race. The [lap-time references](race-data.md) identify the independently selected timing and speed years.

A separate check against [MultiViewer circuit outlines](https://api.multiviewer.app/api/v1/circuits/46/2026) found broadly similar locations at 22 circuits. Madring had no matching outline in that check. At the Red Bull Ring, the older 2022 practice outline differed by roughly 190 m. We retained the more recent race crossings, which agreed with the recorded race speed pattern. The Red Bull Ring location merits a surveyed check.

Run `python3 tools/timing-lines.py /tmp/motorsports-race-cache` with Python 3.11+, NumPy and curl. See [the individual fits](../public/data/timing-lines.json) and [regression checks](../tools/timing-lines.test.mjs).
