# Can the car actually follow the lap?

[Replay Monaco at 1,222 m](https://motorsports-sim.pages.dev/?track=monaco&model=transient&at=1222) or open [Garage](https://motorsports-sim.pages.dev/?view=garage&track=monaco&model=transient&at=1222) and expand **Lap checks**. The original screenshot showed an unrealistically tight line. The previous transient solver accepted almost 49° of steering at the hairpin. It also used 4.63 m of reference distance where the filtered map advanced only 2.49 m. A slow enough lap could appear feasible even if the steering mechanism could never follow it.

The revised planner smooths signed heading changes, preserves segment lengths and solves for a closed loop. The offset path uses its own physical distances. The selected line stays admissible only if steering, loads, power and tire demands pass the checks below. These are simulator consistency checks. A team car, its actual steering rack, a surveyed track and matched telemetry would be needed for performance validation.

## Reproduce the evidence

Run from the repository root with Node 20 or later.

- `npm test` runs the analytic, negative, regression, convergence and application tests.
- `npm run validate` also runs **336 laps** across 24 tracks and both route modes. That includes 240 with Basic across five levels and 96 with [Aero map](aero.md) across both aero-capable levels. The command exits unsuccessfully if a lap fails any check.
- `node tools/validate.mjs --json > validation.json` writes per-lap results. Speeds use km/h, radii and corridor margins use m, steering uses degrees and rate uses degrees per second. The clearance field uses mm. Force mismatches are ratios and lateral error is in g.

### Test progression

| Stage | Experiment | Failure it can catch |
| --- | --- | --- |
| 1. Analytic limits | Skidpads in both directions at three grip levels. Compare speed to √(μgR) and braking reserve to the remaining friction ellipse. Check force balance, brush saturation and relaxation against closed-form results. | Wrong sign, units, friction or double-counted braking and cornering grip |
| 2. Mechanical limits | Compare a 14 m circle with an impossible 3 m radius for every model. Attempt to optimize the impossible lap. Inject a steering jump, extreme acceleration, missing force, negative load and below-road body height. | A solver that accepts anything once it goes slowly enough |
| 3. Dynamic response | Step the suspension under combined braking, cornering and aero load. Mirror lateral input, check axle loads and moments, halve the integration step and vary damper, tire and bump-stop parameters. | Incorrect transfer, unstable integration or disconnected controls |
| 4. Monaco regression | Inspect the 1,208–1,255 m window in this map. Reconstruct the line from coordinates. Deliberately corrupt a speed sample and move one map point. Both changes must fail the independent audit. | Timing that cannot be explained by the displayed geometry |
| 5. Refinement | Replan Monaco at 720, 1,440 and 2,880 stations. Check physical limits on each run. Adjacent results must differ by under 0.30 m in minimum radius, 1.5 km/h in minimum speed and 2% in time. | A fast result that depends strongly on coarse sampling |
| 6. Full calendar | Audit all models on centerlines and optimized lines. Test the Hermanos Rodríguez circuit separately with a deliberately low car and late bump-stop engagement. | Problems outside the reference circuit, including ride height below zero |

The [independent audit](../tools/audit.mjs) reconstructs XY positions from the centerline and offsets. It checks segment distance against speed and elapsed time, work against change in kinetic energy, and lateral acceleration against a circle through three adjacent points. It tests wheel forces, nonnegative loads, gearing, energy, axle balance where applicable, and a 2 m wide footprint extending 1.18 m ahead of the front axle and 0.77 m behind the rear axle at six points per station against the local corridor. It checks the closing segment too. Discrete samples cannot rule out excursions between stations.

The [powertrain tests](../tools/powertrain.test.mjs) exercise the fuel limit, partial-load consumption, gear hunting, a shift spanning the lap seam, zero electrical energy and the influence of each driver control. Injected errors in gear speed, torque interruption, power, fuel flow or pedals must fail both the runtime checks and the independent audit. The latter integrates shaft work and electrical power with segment time and checks fuel energy against the flow cap.

## Live feasibility rules

[The runtime checks](../public/limits.mjs) run before lap selection and setup acceptance. Rejected results are labeled **Excluded**. Their traces cannot win comparisons or a setup search. Changing the model invalidates the applicability of previous results. Keep the model, route, reference design and solver revision together.

- **Steering** uses the larger absolute value of the geometric proxy atan(wheelbase × curvature) and the model's steering estimate. Peak angle is limited to 23° and peak rate to 90°/s, including the lap seam. This is an assumed high-lock steering package and rate budget. Even the point mass gets a geometric feasibility check. The front wheels use ideal Ackermann geometry with a separate 30° wheel limit. Steering effort and linkage interference remain unknown.
- **Power and loads** require finite positive motion, nonnegative wheel loads, combined longitudinal and lateral reserve, propulsion power within engine and ERS limits and a lap within the energy budget.
- **Transient** additionally rejects tire demand above 100%, negative front or rear axle ride height or excessive force mismatch. The latter is the magnitude of the difference between summed tire forces and required longitudinal and lateral forces divided by weight plus downforce. Limits are 1% RMS over stations and 10% peak. These are engineering tolerances. A failure indicates that the prescribed trajectory is not tracking well enough to score.
- **Aero map** requires nonnegative axle heights, drag and axle downforce. In Transient the larger of the two axle height discrepancies at each station must stay within 5 mm peak and 0.5 mm RMS across the lap. The independent audit also checks the drag components and downforce totals.
- **Offline checks** include a 0.05 g lateral discrepancy limit, 1.55 m minimum car-center setback and nonnegative sampled body margin. They are independent of the selection logic. The full matrix audits the default car. Arbitrary manual configurations receive the runtime checks.

## Monaco results with Basic aero

| Stations | Optimized transient time | Minimum speed | Peak steering demand |
| ---: | ---: | ---: | ---: |
| 720 | 69.629 s | 43.00 km/h | 21.99° |
| 1,440 | 70.154 s | 42.70 km/h | 22.25° |
| 2,880 | 70.568 s | 42.36 km/h | 22.31° |

The screenshot's original 364 m location is now near 1,222 m from the estimated timing line, at about 48 km/h with interpolated telemetry. The car slows further before the apex. The minimum three-point radius is 8.32 m. The [timing-line audit](timing-lines.md) explains where station zero falls on each map.

Formula 1's [Monaco technical discussion](https://www.formula1.com/en/latest/article/f1-inbox-your-questions-on-hamilton-tyresand-leclercs-home-race-monaco-grand-2019.4zHk6V0eVvQ5g4yIl3KHk) gives roughly 21–22° of steer for a historical car, and its [circuit notes](https://www.formula1.com/en/latest/article/the-monaco-grand-prix-did-you-know-.kpkQTsX17sDHrv3KgBAdr) give roughly 50 km/h at Turn 6. These are historical context for a broad plausibility test. No speed target enters the solver. The [Mercedes team explanation](https://www.mercedesamgf1.com/news/how-to-approach-a-lap-of-monaco) also describes changing steering geometry for this corner.

The 720-station lap is 0.94 s quicker than the finest run. Treat small predicted gains cautiously. The model still assumes a flat circuit, an estimated or assumed width (12 m at Monaco), idealized controls and a prescribed path. It has no free-yaw integration, tire temperatures, measured grip or floor-contact dynamics. An apparently clean trajectory can still be wrong. The next test requires measured speed, steering, lateral acceleration and sector times from the same car and session, with a separate holdout run.

## Default calendar audit

All 240 Basic runs passed on the 720-station mesh. The smallest sampled body margin was 0.43 m at Yas Marina. The smallest axle ride height was 4.83 mm on the centerline at Hermanos Rodríguez. The maximum lateral discrepancy was 0.0233 g. For the transient runs, the largest RMS tire-force mismatch was 0.136% and the largest individual mismatch was 0.760%. These values apply to this revision and the default setup only.

All 96 additional Aero map runs passed. Across the 48 mapped transient laps the largest RMS height discrepancy was 0.204 mm and the peak was 3.47 mm.

## 2027 design checks

The [technical reference](engine.md#2027-qualifying-reference) covers a dry qualifying simulation. The [mesh tests](../tools/scrutineering.test.mjs) inspect the unbatched Three.js vertices before animation, across every whole degree of wing incidence from 4° to 32°. They check the front and rear profile and endplate envelopes, three foils per wing, the exhaust outlet and the placement of the central and endplate lights. The two mirror lights are counted. The body frame assumes the rear axle and differential share an X plane. Suspension movement and exaggerated replay pose are separate from the inspection coordinates.

- **Mass and suspension.** The 784 kg default includes 4 kg of fuel. With the assumed 46 kg tire set the 780 kg fuel-free car clears the provisional 772 kg threshold. Running mass stays constant during a lap. Centered rims at the configured camber and toe put the inboard planes at 598.2 mm front and 520.0 mm rear. The axle limits are 603 and 525 mm. Each axle has its own lever arm in both load transfer and ride dynamics.
- **Damping and steering.** The passive force magnitude grows with compression at fixed nonzero speed. A 1:1 motion ratio and bounded gain of 0.8 to 1.2 give a maximum gain ratio of 1.5. An ideal vertical steering axis implies zero steering-induced heave. A separate ±27° virtual rack sweep checks minimum wheel articulation at zero toe. The operational 23° equivalent-angle limit still applies during a lap.
- **Brakes.** The axle models assume six opposed pistons per caliper, diameters of 36 mm front and 33 mm rear, effective radii of 140 and 120 mm, and pad friction of 0.46. One symmetric command per axle and a 150 bar pressure ceiling limit braking in the speed solver. The calculated unassisted rear capacity is 4,249 Nm per wheel at 150 bar. Contact patch response varies with tire load. A physical pressure test and failure-mode checks are still required.
- **Power unit.** The [deployment planner](powertrain.md) limits electrical torque using the 0.97 regulatory conversion and a 500 Nm bound. The drive model uses 94% conversion efficiency. Cumulative DC output represents discharge only, with no regeneration or storage losses. The design screen now runs for each lap, including manual controls and season trials.

To run the 336 baseline cases and then reproduce the 192-row setup audit, use the following commands from the repository root. The two sets share 168 optimized-line baseline cases.

```sh
npm ci
npm run build
npm run validate
node tools/season-study.mjs > qualifying.json
node tools/scrutineer.mjs qualifying.json > qualifying-audit.csv
```

The second run replays both recorded times per track and checks the original abrupt-power-drop diagnostic alongside the tighter runtime rules. A failed lap, failed audit or flagged drop produces a nonzero exit. The count covers simulated scenarios only. Full FIA review still requires inspection CAD including reference surfaces, gap gauges and mounting details, certified components, measured masses, safety tests, ECU traces, event instructions and scrutineering. The wing visualization does not supply the empirical aero map.
