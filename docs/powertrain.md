# Engine and driver inputs

Open the [Engine panel](https://motorsports-sim.pages.dev/?view=garage&system=engine). **Optimize inputs** searches checked driver settings on the current track. Under **Base design**, **Optimize engine & inputs** also searches the torque curve and final gearing. **Optimize lap** includes the checked variables from every subsystem. All three actions rerun the racing line and speed calculation for each candidate. The original setup stays in the search.

Use **Replay best** to overlay the starting traces as dashed lines. Scrub speed or any of the three input channels to see the gear, RPM, engine torque, combustion power and electric power at the same station. The summary gives estimated fuel and electrical use, time braking and total gear changes for one lap. In **Season**, each circuit can have different driver settings within its bounds. The hardware stays shared.

## What the search controls

| Setting | Design range | Circuit adjustment | Effect |
| --- | --- | --- | --- |
| Upshift target | 9,500–12,400 rpm | ±2,000 rpm | Selects where the gearbox moves up. Downshifts wait for road speed to fall 6% below the corresponding upshift speed. |
| Throttle pickup | 30–600 ms | ±300 ms | Sets the duration of a linear ramp after each preview braking zone. The solver can use less power if traction or the next corner requires it. |
| Braking limit | 70–100% | ±22 percentage points | Limits the fraction of available braking grip. A backward pass computes the latest feasible braking points given upcoming speed limits. |
| ERS exit bias | −4 to 6 | ±5 | Positive values favor slower exits. Negative values favor faster sections. Zero targets equal kJ per eligible meter until power or demand saturates. |
| Torque peak | 6,500–10,500 rpm | Shared | Moves the peak of the underlying torque curve, trading low-speed torque against top-end power. |
| Top gear redline | 280–400 km/h | Shared | Scales all eight fixed ratios. |

The search minimizes simulated lap time. It varies these settings over a lap and derives the commands at each station from the resulting speed envelope. It does not fit an independent throttle, brake and shift command at every station. The throttle and brake traces represent normalized demand. Fuel consumption is an output. There is no fuel-saving objective or fuel mass depletion. A result is the fastest feasible candidate evaluated, with no guarantee of a global optimum.

## Calculation

1. Compute a preview speed envelope using the motor power cap on eligible straights and gentle bends. Use cyclic forward acceleration and backward braking sweeps, starting at a slow station so a timing-line crossing does not reset the gearbox.
2. Infer where positive wheel work exceeds combustion output. Allocate electrical energy by distance weighted by (60 / mean speed in m/s) raised to the exit bias. Redistribute allocations above the local demand or power cap among the remaining stations. The total allocation stays within the energy budget. Actual use can be lower. The eligible zones use absolute reference curvature below 0.004 per meter, fixed across lines.
3. Resolve speeds with gear changes, electrical limits and throttle ramps. An upshift reduces available engine torque by an assumed 60% during the configured shift duration, averaged over each affected segment. Electric assistance remains available. Each gear is subject to a 12,500 rpm ceiling. The transient solver retains the pickup plan and can tighten deployment limits through suspension feedback after its first corrected pass. It recomputes gear, tire limits and pedal demand on every pass.
4. Compute wheel work from modeled road load plus mass times acceleration, multiplied by actual segment distance. Use mean segment speed to convert between power and force. The engine map uses entry RPM. Combustion supplies positive demand first, followed by electric assistance at 94% conversion efficiency. Final drive efficiency is 95%. Negative tire effort uses friction brakes. Braking time counts segments with more than 100 N of braking effort.
5. Sweep backward around the lap to taper electrical power before a reduction. At speeds of 210 km/h and above, the solver targets a fall rate of 47 kW/s above 100 kW when the next sample has nonnegative wheel demand and no gear change. The margin covers speed discretization. Each change reduces the local energy allowance and triggers a new speed solve. The final check rejects applicable reductions over 50 kW/s, including across the timing line. The check uses adjacent station averages. Official one-second windows, full driver-demand logic and sector exceptions need event-specific data.
6. Apply the [lap checks](validation.md) before scoring. Replay the chosen candidate to compare with the starting setup.

## Calibration and limits

The [powertrain module](../public/powertrain.mjs) uses a 396 Nm peak envelope, low-speed torque loss and high-speed falloff. Actual output is also capped by fuel energy flow and RPM-dependent thermal efficiency. Peak efficiency occurs at 10,400 rpm and partial load reduces efficiency. Fuel use assumes 43 MJ/kg and zero flow on overrun. The [2027 Section C reference, C5.2](https://www.fia.com/system/files/documents/fia_2027_f1_regulations_-_section_c_technical_-_iss_05_-_2026-12-10.pdf#page=72) informs the fuel energy ceiling. [ETH Zürich's Formula 1 research](https://idsc.ethz.ch/research-guzzella-onder/research-projects/Formula1.html) provides context on optimizing hybrid deployment and gearshifts.

These curves and response times are illustrative. There is no team dynamometer calibration, turbo transient, thermal state, clutch or engine inertia model, regeneration, event-specific deployment rule set or rules certification. Driver timing is quantized by spatial resolution. Small lap gains warrant a finer-mesh replay.

## Lap CSV

The inputs are step values over the following segment. `throttle`, `pickup`, `brakeInput` and `cut` are fractions. `brake` remains available braking force in N. `gear` is the engaged gear and `shift` is the signed gear change. `rpm` is engine speed, `torque` is delivered engine torque in Nm, `iceKW` and `dc` are combustion and electrical power in kW. `ersLimit` is the allocation in kJ/m, `energy` is cumulative MJ, `fuelRate` is kg/s and `fuel` is cumulative kg. For models with axles, `frontBar` and `rearBar` give gauge pressure for the two hydraulic circuits. Cumulative readings are taken at segment entry. Include the last segment when integrating totals.
