# Race time references

Click the dated median beside **Sim lap** on Circuit, Garage or Compare. Move across the chart or use the slider to inspect any lap number. The dashed line is the overall race median and the orange horizontal line shows the selected simulation. Up arrows mark observations above the zoomed scale. **Full range** includes interruptions at their full duration. **Season** lists the same reference next to the simulated baseline.

[Compare → Time](https://motorsports-sim.pages.dev/?view=compare&plot=time) overlays a separate dashed line for the median elapsed time at each distance. **Gaps** subtracts the elapsed time of the fastest eligible simulated lap at that station. Click the sample label to toggle the overlay. The recorded reference does not influence optimization, lap eligibility or the five simulated cars.

## Coverage

The snapshot has 27,482 timed driver laps across 1,424 race lap numbers. Each reference is the latest Grand Prix at the physical circuit through December 2026. See the Formula 1 results for [2026](https://www.formula1.com/en/results/2026/races), [2025](https://www.formula1.com/en/results/2025/races) and [2021](https://www.formula1.com/en/results/2021/races).

| Venue | Race times | Distance trace |
| --- | --- | --- |
| 19 other venues | 2026 | 2026 |
| Budapest | 2026 | 2025 |
| Sakhir and Jeddah | 2025 | 2025 |
| Portimão and Istanbul | 2021 | 2021 |

The 2026 Bahrain event at Sepang does not provide a Sakhir reference. The 2026 Budapest position sample covered about 1.6 times the expected lap length and its speed pattern did not line up with the circuit. The distance trace uses the 2025 race there. No other circuit substitutes an earlier year for the speed sample.

## How the statistics differ

1. **Race median** pools every positive recorded Grand Prix lap duration, with one observation per driver and lap number. Sprint races, practice and qualifying are separate sessions and excluded. Starts, pit stops, safety cars, traffic and race interruptions remain included. A driver who completes more laps contributes more observations.
2. **Lap chart** takes the median of those durations separately for each driver's lap number. Each point has its own driver count. Midpoints of even samples are retained until display rounding. The median of this chart need not equal the pooled median.
3. **Distance trace** uses a subset with speed measurements. For [OpenF1](https://openf1.org/docs/) the script finds the four consecutive lap numbers from lap three onward whose pooled median is closest to race pace, then requests about five lap durations of speed samples across the grid. This deliberately selects representative pace and misses some changes in fuel, tires, weather and traffic. For 2021 it matches [Jolpica](https://github.com/jolpica/jolpica-f1) lap times to the historical [FastF1](https://github.com/theOehrly/Fast-F1) stream using driver number and lap number, requiring crossing intervals to agree within 350 ms. Those two races use the full available speed stream.

The script integrates speed with the trapezoid rule and rejects incomplete laps, gaps over 1.5 seconds and integrated distances outside ±4% of circuit length. It normalizes each accepted lap to circuit length, rotates it to the map origin, and takes the median cumulative time at 201 evenly spaced points. The 3,964 accepted laps are a separate sample. The trace endpoint can differ from the headline median. The curve represents a statistic across cars, with no guarantee a single car drove that lap.

The map origins come from aligning centered XY position traces and map outlines by rotation and cyclic shift over 1,000 arc-length samples. Offsets are rounded to 10 m. The Monaco position reference uses 2025 because the attempted 2026 position queries returned no observations. Its time and speed data are from 2026. Singapore's previous outline ran opposite to race direction and is now reversed. The chart's zero is the simulator map start. Local errors of tens of meters remain possible because of sampling, course geometry and line choice.

A simulated flying lap and a typical race lap have different operating conditions. A smaller difference is not evidence of a better calibrated model. The validation suite separately checks the alignment of the broad sequence of slow and fast corners. Read [what the physics tests cover](validation.md).

## Rebuild

Run `python3 tools/race-data.py /tmp/motorsports-race-cache` from the repository with Python 3.11+, NumPy, curl and network access. Use an empty cache to refresh. Rerunning after a rate limit reuses completed downloads. The [generated module](../public/race-data.mjs) includes source links for the individual sessions, trace sample sizes, years, map offsets, per-lap counts and timing aggregates in milliseconds. No service keys or runtime data requests are needed for these references.
