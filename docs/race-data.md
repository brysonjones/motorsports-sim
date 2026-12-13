# Race time references

**Circuit**, **Garage**, **Compare** and **Season** show one median flying lap per circuit. Click the dated median beside **Sim lap** to see the sample size and the simulated time minus the reference. A negative difference means the simulation was faster. Both displayed times are rounded to milliseconds before subtraction.

[Compare → Time](https://motorsports-sim.pages.dev/?view=compare&plot=time) overlays a separate dashed line for the median elapsed time at each distance. **Gaps** subtracts the elapsed time of the fastest eligible simulated lap at that station. Click the sample label to toggle the overlay. The recorded reference does not influence optimization, lap eligibility or the five simulated cars.

## Coverage

The filters retain 23,071 of 27,482 timed driver laps across 24 circuits. Each reference is the latest Grand Prix at the physical circuit through December 2026. See the Formula 1 results for [2026](https://www.formula1.com/en/results/2026/races), [2025](https://www.formula1.com/en/results/2025/races) and [2021](https://www.formula1.com/en/results/2021/races).

| Venue | Race times | Distance trace |
| --- | --- | --- |
| 19 other venues | 2026 | 2026 |
| Hungaroring | 2026 | 2025 |
| Bahrain International and Jeddah Corniche | 2025 | 2025 |
| Portimão and Istanbul Park | 2021 | 2021 |

The 2026 Bahrain event at Sepang does not provide a reference for Bahrain International. The 2026 Hungaroring position sample covered about 1.6 times the expected lap length and its speed pattern did not line up with the circuit. The distance trace uses the 2025 race there. No other circuit substitutes an earlier year for the speed sample.

## Median flying lap

Each timed driver lap has equal weight. A driver who completes more eligible laps contributes more observations. Only Grand Prix sessions are used.

1. Exclude lap one for every driver, missing start times, and nonpositive durations. Remove pit entry and exit laps using OpenF1’s out-lap marker and the preceding lap. For 2021 use Jolpica pit stops and the following lap.
2. Match individual start and finish times against Safety Car, virtual Safety Car and red flag periods from OpenF1 race control or the archived FastF1 track status stream. Any overlap disqualifies the lap. A suspended race stays blocked until it resumes. Exclude identifiable lap deletions in the race-control messages and honor reinstatements.
3. Compute the median of the remaining times and the median absolute deviation (MAD) from it. Remove observations on either side more than three scaled MADs away, with a 1 ms lower bound on the cutoff. The cutoff is `max(1 ms, 3 × 1.4826 × MAD)`.
4. Take the median across all retained laps. At Suzuka this leaves 917 of 1,106 laps and gives 1:35.307.

This is a race estimate. Fuel load, tire age, traffic, weather and local yellow flags can still affect it. The filter does not establish free air or qualifying pace.

## Distance trace

The distance trace uses the same filters on a smaller telemetry sample. For [OpenF1](https://openf1.org/docs/) the script finds the four consecutive lap numbers from lap three onward whose unfiltered pooled median is closest to the unfiltered race median, then requests about five lap durations of speed samples across the grid. This deliberately selects representative pace and misses some changes in fuel, tires, weather and traffic. For 2021 it matches [Jolpica](https://github.com/jolpica/jolpica-f1) lap times to the historical [FastF1](https://github.com/theOehrly/Fast-F1) stream using driver number and lap number, requiring crossing intervals to agree within 350 ms. Those two races use the full available speed stream.

The script integrates speed with the trapezoid rule and rejects incomplete laps, gaps over 1.5 seconds and integrated distances outside ±4% of circuit length. It normalizes each accepted lap to circuit length, and takes the median cumulative time at 201 evenly spaced points. The 3,616 accepted laps are a separate sample. The trace endpoint can differ from the headline median. The curve represents a statistic across cars, with no guarantee a single car drove that lap.

The simulator starts each lap at the [estimated race timing line](timing-lines.md). Race telemetry starts at the recorded crossing. Marina Bay’s previous outline ran opposite to race direction and is now reversed. Local errors of tens of meters remain possible because of sampling, course geometry and line choice.

A simulated flying lap and a typical race lap have different operating conditions. A smaller difference is not evidence of a better calibrated model. The validation suite separately checks the alignment of the broad sequence of slow and fast corners. Read [what the physics tests cover](validation.md).

## Rebuild

Run `python3 -B -m unittest discover -s tools -p test_flying_laps.py` to check filtering. Run `python3 -B tools/race-data.py /tmp/motorsports-race-cache` from the repository with Python 3.11+, NumPy, curl and network access. Use an empty cache to refresh. Rerunning after a rate limit reuses completed downloads. The [generated module](../public/race-data.mjs) includes source links for the individual sessions, trace sample sizes, years, map offsets, retained and total lap counts and timing aggregates in milliseconds. No service keys or runtime data requests are needed for these references.
