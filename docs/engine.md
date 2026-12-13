# Vehicle design and lap simulation

## Objective

Minimize a dry flying lap on the selected circuit or the sum across [24 rounds](#season-search). Hold tire technology, ambient conditions, engine efficiency and available electrical energy fixed during setup searches. Show the fastest **evaluated** setup and the starting setup, with enough detail to reproduce both. This is an engineering sandbox. No performance prediction has been validated against a team car.

See [validation tests and limitations](validation.md) for the Monaco repair, independent checks and resolution study. The current solver revisions are QSS-5 and Transient-4.

## Delivery plan

1. **Lap solver.** Project and smooth the public map, compute a periodic speed envelope, synchronize the map and telemetry, and compare four quasi-steady models. Check cornering on a circle, grip in combined loading, lap closure and the response to model changes.
2. **Design study.** Expose model-specific inputs, run a bounded search in a worker, show changes, offer replay, apply and export. Verify that a replay reproduces the time and no result is worse than its seed.
3. **Geometry and motion.** Build an original 3D open-wheel car with the solver's dimensions. Drive steering, wheel rotation, body attitude and load readouts from lap samples. Test rotation, playback, reduced motion, responsive layout and low graphics capability.
4. **Calibration before higher precision.** Replace the public map with surveyed centerline, widths, banking, elevation and kerbs. Fit tire force versus load, slip and camber, brake and motor maps, ride heights and aero maps using data with permission. Compare simulated speed, acceleration and splits on held-out laps. Require convergence on mesh refinement, recorded input versions and residual plots before claiming real-world accuracy.
5. **Transient verification.** Add sideslip, yaw rate, sprung roll/pitch/heave, four unsprung masses, wheel spin and damper curves. Validate with step steer, constant-radius sweeps, braking and bumps. Use [Chrono vehicle models](https://api.projectchrono.org/development/vehicle_models.html) as a multibody cross-check. A steady-state envelope misses transitions, as discussed in [SAE 2000-01-3563](https://saemobilus.sae.org/papers/lap-time-simulation-comparison-steady-state-quasi-static-transient-racing-car-cornering-strategies-2000-01-3563).
6. **Joint design and control.** Solve track position, steering, throttle, brake, wing state and electrical deployment together by direct collocation with track boundaries, combined slip, state of charge and event limits. Re-run top designs under tire, weather and model uncertainty. Rank on held-out conditions and verify transient feasibility before selecting a design. Record regulatory revisions, evidence and unanswered checks per design.

## Technical basis

Milliken & Milliken, *Race Car Vehicle Dynamics*, SAE, 1995, is the modeling reference. The following connects the book to implementation decisions. All numerical calibration values here are illustrative.

| Book sections | Implementation |
| --- | --- |
| 2.1, 2.4, 2.7, 9.3, 14.3 | Friction ellipse. Each axle spends part of its force budget turning. Tire friction coefficient declines with vertical load. |
| 5.3–5.9, 7.1, 8.8 | Steady bicycle force and yaw equilibrium, linear slip angles for steering diagnostics and a fixed path. |
| 7.4, 16.1, 18.4–18.5, 20.3 | Distribute roll moment between axles using elastic and geometric components. Compute pitch transfer and limit braking by the first axle to saturate. |
| 3.9, 15.7, 15.12 | Use dynamic pressure times effective force areas. Aerodynamic balance changes individual axle loads. |
| 6, 11, 17, 22 | Future transient response, test design, suspension kinematics and damping. Static wheel rates alone cannot identify a damper setup. |

The spatial method follows the forward/backward concept in [TUM's lap time simulation](https://github.com/TUMFTM/laptime-simulation). This code is an independent implementation. Circuit layouts use illustrative maps from [Bacinger](https://github.com/bacinger/f1-circuits). Sample a periodic polyline and smooth the signed heading increments. Integrate with uniform metric steps and apply minimum-norm heading corrections to close the loop. Sweep cyclically until both propulsion and braking bounds hold. Segment time is twice the distance divided by the sum of endpoint speeds. Compare results only on the same mesh, line mode and model.

## 2027 qualifying reference

Pinned to [FIA Section C, Issue 05, 10 December 2026](https://www.fia.com/system/files/documents/fia_2027_f1_regulations_-_section_c_technical_-_iss_05_-_2026-12-10.pdf). Review the [FIA index, including Section B](https://www.fia.com/regulations/category/110) before changing this profile. These are selected screens for a normal dry qualifying lap. Passing them does not establish compliance.

| Article | What is checked or assumed |
| --- | --- |
| C2.3.3 | Wheelbase at legality setup ≤ 3.4 m. |
| C4.1–2, C4.7 | Qualifying minimum is 726 kg plus nominal tire mass. Use **46 kg as a placeholder** until the official value is supplied. The model subtracts 4 kg of assumed fuel from running mass. On level ground front and rear masses must be at least 44% and 54% of the minimum respectively. Heat hazard provisions excluded. |
| C5.1, C5.2 | Assume a 1.6 L V6. The 3,150 MJ/h ceiling gives 875 kW of fuel input. RPM, load and a torque curve determine shaft power. RPM and partial-load flow are checked per segment. Per-cylinder distribution remains unknown. |
| C5.2.7–10 | Absolute DC limit 375 kW. Use at most 300 kW propulsion for this qualifying study and 4.5 MJ of usable state-of-charge swing. No harvesting. Event-specific speed curves in FIA-F1-DOC-111, sporting limits, per-lap recharge allowances and losses beyond the modeled efficiencies require further data. |
| C9.6 | Eight fixed forward ratios modeled through their redline speeds. Upshifts include a finite torque cut. Ratio nomination is unchecked. |
| C3, C10–C15 | Aerodynamic volumes, active states, suspension geometry, wheels, brakes, structural testing and cockpit requirements still need geometric or test evidence. The car is conceptual. |

See the [design checks and repeatable audit](validation.md#2027-design-checks) for the mesh, damping, rim placement, brake and energy constraints.

## Solver details and limits

The four quasi-steady modes retain parasitic drag, rolling resistance, gearing and the electric budget. Point mass spends one combined-force budget across all tires. Bicycle solves steady front and rear lateral forces from force and yaw balance, includes longitudinal transfer, rear drive, brake bias and simplified slip-angle steering. Full car separates four normal loads and accounts for load sensitivity. Full car + aero adds a quadratic wing drag penalty, downforce and axle balance. These are progressively richer **quasi-steady** models. None integrates free yaw or vertical transients.

- 720 equal stations use periodic 13 m Gaussian smoothing. The solver uses the map direction and a scaled distance, flat road, no wind and air density 1.2 kg/m³. Lateral demand is mass × speed² × signed curvature. Tire force capacity is proportional to load raised to one minus the load exponent, normalized at 2 kN. The exponent uses a 200 N floor in the coefficient. Combined-slip longitudinal capacity uses 1.06 times the remaining circular reserve. The pair model assumes ideal sharing within an axle.
- Front normal load is static weight plus front downforce minus mass × longitudinal acceleration × CG height / wheelbase. Roll centers are assumed at 45 and 75 mm. Axle roll stiffness is wheel rate × track² / 2 plus anti-roll bar stiffness. Elastic moment uses CG height above the interpolated roll axis. The geometric contribution uses axle lateral force × roll center height. Transfer clips at wheel unload. Geometry, tire response and aero surfaces need calibration.
- Drag and downforce are dynamic pressure times effective area. Wing incidence in degrees adds 0.00092 × angle² to drag area and 0.105 × angle to downforce area. Those coefficients are hypotheses. No CFD is performed.
- [Engine and driver controls](powertrain.md) combine a torque and efficiency map, a fuel flow limit, shift interruptions, throttle pickup, bounded braking and demand-weighted electrical deployment. See the linked notes for the control search and additional CSV fields.
- Single-lap quasi-steady search includes the starting setup, 64 deterministic Halton candidates and four rounds of decreasing coordinate steps, skipping duplicates. Locked technology assumptions prevent the search from simply buying grip or power. The objective is elapsed seconds. Manual edits invalidate the prior search. Use the JSON study for run history and the lap CSV for samples. Running `node tools/benchmark.mjs` repeats the default study and replays its winner at four resolutions.
- CSV uses SI units except gear, rpm, electrical power in kW and energy in MJ. Positive lateral acceleration indicates a right turn in the map frame. FL, FR, RL and RR are vertical loads in newtons. Steering is an approximate road wheel angle from a linear slip model. In the quasi-steady solvers body roll and pitch are static estimates. Neither travel limits nor transient feasibility are guaranteed.

## 3D replay

The [garage](https://motorsports-sim.pages.dev/?view=garage) uses a local Three.js bundle and WebGL 2. The axles, separate front and rear track widths and wing angles follow setup inputs. A simplified steering estimate, wheel travel from aerodynamic load, quasi-static roll and pitch, and distance-based wheel rotation tie the geometry to the simulator. The visual tire radius is 357 mm. Bodywork and links are conceptual, with no interference checks. Altering the mesh does not recalculate aerodynamic coefficients.

[Chase](https://motorsports-sim.pages.dev/?view=garage&camera=chase) samples a spline through the same filtered stations as the solver. The car stays in camera coordinates while the local track translates and rotates under it. Paint and barriers are illustrative. Widths use the estimates described below. Only the local branch appears at the crossover. The 2D poster uses the original schematic outline, so slight offsets between views are expected.

## Racing line and main camera

The default [optimized view](https://motorsports-sim.pages.dev/) and the [centerline view](https://motorsports-sim.pages.dev/?line=center) share the same station coordinate. The close-up camera highlights the selected route with a solid line. The centerline remains available by direct link for controlled comparisons. Next apex pauses playback near an inside approach. It identifies clipping points near distinct curvature peaks where the path runs at least 1 m inside. These markers do not correspond one-to-one with numbered turns.

### Source and geometry

[TUM's track database](https://github.com/TUMFTM/racetrack-database) supplies estimated left and right half-widths for 12 venues. Paired width columns are aligned to each map in the [calendar](../public/data/calendar.json), interpolated by fractional distance and smoothed with a three-point weighted average. The remaining maps assume a 12 m corridor. Geometry and widths come from different sources and vintages. These estimates are unsuitable for track-limit adjudication or real driving guidance. See the [sources and licenses](../public/data/SOURCES.txt).

The vehicle center must stay at least 1.55 m inside each estimated boundary at each station. That allows a 2 m car envelope plus 0.55 m per side. The constraint is a lateral approximation and does not check the swept corners of a rotating chassis. The reference station remains fixed across replays. In exported lap CSV files, s is the reference position in meters, travel is the cumulative distance on the chosen route and offset is signed lateral displacement in meters.

### Path selection and verification

1. Generate seven bounded alternatives by moving the reference points along local normals. Accelerated projected gradient minimizes a discrete bending cost with several signed length weights. Shorter and wider arcs compete. Two variants shift corner timing early or late.
2. Compute signed curvature and segment lengths for each trajectory. Each offset segment uses its Euclidean chord length in meters. Preserve electrical deployment zones in reference coordinates so searching a different line cannot unlock extra boost zones.
3. Score the seven alternatives and the centerline with the current vehicle and model. Find low-curvature joins near nine evenly spaced boundaries on each circuit. Select the fastest splits over the intervals and blend the offset profiles at joins. Re-simulate this ninth route as a complete lap to include the effects of braking and corner exits. Keep the fastest complete lap, including the centerline as a fallback.
4. Repeat for each setup evaluated by the garage optimizer in optimized mode. In centerline mode all setups follow the fixed reference. Neither mode proves a global optimum. The full-car and point-mass models can prefer different paths.

## Transient model

The fifth level adds seven vertical degrees of freedom to the prescribed-path planner. The reference car shares the same aero and power assumptions as Full car + aero. This is a hybrid simulation. Neither the lateral path nor free yaw evolves from driver commands. Its constants are demonstrative.

- Milliken & Milliken sections 6.2, 14.3, 16, 18 and 22 inform the spring and damper response, load sensitivity and combined slip. [Project Chrono's tire models](https://api.projectchrono.org/development/wheeled_tire.html) and [SAE 900129](https://saemobilus.sae.org/papers/lateral-stiffness-cornering-stiffness-relaxation-length-pneumatic-tire-900129) provide context for finite tire response. The implementation uses its own simplified brush law.
- Body heave, roll and pitch and four independent wheel displacements integrate at steps up to 2 ms about the loaded static position. The final four seconds of the previous lap initialize the replay. Spring, asymmetric compression/rebound damping, progressive bump stop and anti-roll reactions couple the corners. Radial tire springs have 190 Ns/m damping and cannot carry tension. Sprung mass radii of gyration are assumed to be 0.56 m for roll and 1.32 m for pitch.
- Target axle force splits in proportion to tire capacity within each pair. The model inverts a saturating cubic brush curve, integrates the slip response to a ramp in requested slip over each segment, then evaluates combined force at the actual normal load. Longitudinal relaxation distance is 65% of lateral. Stiffness scales as the load ratio to the power 0.86. Drive slip and cornering dissipation enter the following speed pass as resistance scaled by speed squared. Tire force tracking error reduces the available force budget with a further 3% modeling reserve.
- The aero solver initially screens lines. The transient solver reevaluates the centerline and two promising alternatives with four feedback passes for Basic or six for Aero map, blending each new correction at 55% after the first. This is an approximate iteration with no guarantee of convergence. Peak demand above 100% triggers a warning and disqualifies that setup from a search win. A transient setup study uses 24 low-discrepancy proposals plus the seed and three coordinate sweeps to limit runtime.
- The wheel table and CSV label front left, front right, rear left and rear right as FL, FR, RL and RR. Travel in mm is positive in compression, damper rate is in m/s, heave and vertical wheel motion in m, slip angle in degrees, slip ratio and grip use in percent, and Fx/Fy in N. Demand is requested force as a fraction of grip before saturation. Grip use is the relaxed, saturated result. Wheel spin dynamics, free steering, tire heat, road profiles and measured damper curves are still outside this model.

## Baseline and track setup

The [2027 calendar](https://www.formula1.com/en/racing/2027) supplies 24 rounds. The [map data](https://github.com/bacinger/f1-circuits) are schematic. Twelve circuits use aligned [TUM width estimates](https://github.com/TUMFTM/racetrack-database). The remaining twelve use an assumed 12 m width. See [data provenance](../public/data/SOURCES.txt). Curvature smoothing, width uncertainty and layout revisions can substantially change the results.

**Base design** changes the car shared across rounds. Mass, distribution, wheelbase, CG, track, unsprung mass, powertrain hardware, base aero and tire calibration stay fixed during season searches. **Track setup** edits offsets from the baseline at the active venue. The limits below are illustrative engineering assumptions. They imply no particular FIA legality, availability of parts or compliance with parc fermé restrictions.

| Setup | Absolute range | Travel either way from base |
| --- | --- | --- |
| Front / rear camber | −4.5 to −0.5° / −3.5 to 0° | 1.4 / 1.2° |
| Front / rear toe per wheel | −0.35 to 0.25° / −0.10 to 0.40° | 0.18° |
| Front / rear ride height | 40–90 / 50–100 mm | 18 / 20 mm |
| Wheel rate, each axle | 90–360 N/mm | 80 N/mm |
| Anti-roll stiffness, each axle | 0–150 kNm/rad | 50 kNm/rad |
| Compression damping, each axle | 1.5–12 kNs/m | 3.5 kNs/m |
| Rebound multiplier | 1–2 | 0.45 |
| Bump stop gap | 10–65 mm | 18 mm |
| Wing incidence | 4–32° | 12° |
| Front downforce share | 34–54% | 6 percentage points |
| Upshift target | 9,500–12,400 rpm | 2,000 rpm |
| Throttle pickup | 30–600 ms | 300 ms |
| Braking limit | 70–100% | 22 percentage points |
| ERS exit bias | −4 to 6 | 5 |
| Front brake share | 45–72% | 9 percentage points |

Base design also exposes the shared ranges beside each slider. For example, running mass spans 776–880 kg, wheelbase 3,050–3,400 mm, and CG height 225–370 mm. The endpoints let you explore sensitivity. Combining individually allowed values can still fail the lap checks. The full-car models exclude laps with negative axle clearance. The steady models estimate compression from incremental axle loads and wheel rates, using the aero map’s running heights when enabled. Transient checks heave and pitch directly and reduces the integration step for high damping on light wheels. Neither approach checks the entire floor surface or kerb contact.

Both limits apply at once. A 31° wing baseline permits 19–32°. Applying a study replaces all track offsets. Editing the baseline retains and clips existing offsets to the new limits. Model selection determines which controls affect a lap. All models include the four driver settings. Bicycle adds brake bias, Full car adds alignment and elastic suspension, Full car + aero adds wing and balance, and Transient adds dampers and bump stops.

Alignment is a heuristic. The axle grip multiplier uses quadratic losses around reference camber and toe, plus a correction dependent on lateral acceleration. Squared toe contributes scrub resistance. Changing average static ride height shifts the assumed CG. With Basic aero, squared deviations from 65 mm front and 75 mm rear reduce floor downforce area. The optional [aero map](aero.md) feeds running heights back into floor efficiency and load distribution. Add `--map` to either season command below to reproduce that mode.

### Season search

Read the [objective and weighting guide](objectives.md) for scoring and examples. Each circuit starts from the same shared car. The search tries each endpoint and the halfway setting from the baseline to each endpoint for every enabled control on the baseline path, keeping improvements. It replays the top two proposals with line selection enabled when requested. Transient mode uses the aero model for screening and adds two packages at ±75% of the allowed damper and bump-stop travel before final evaluation. A feasible baseline remains eligible throughout. The solver can miss better interior points, independent damper settings or interactions between variables. No global optimality is implied.

From the repository root, run `node tools/season-study.mjs 3` for Full car + aero or `node tools/season-study.mjs 4` for Transient. Both print the default optimized-line study as JSON. The browser uses the same search in a worker.

### Replay and comparison

[Compare](https://motorsports-sim.pages.dev/?view=compare) opens a synchronized race. Each lap inverts its cumulative time array independently. The map shows positions along the reference circuit and the close-up follows the selected model’s lateral offset. Each gap is the time since the current leader crossed that car’s position. The first finisher remains the reference. Hidden cars still count. All cars wait at the line until the last finishes and the replay loops after two simulated seconds. The **Time** plot compares five cumulative times against common reference distance. Each model chooses its own line in optimized mode. Use the [fixed-route comparison](https://motorsports-sim.pages.dev/?view=compare&line=center) to isolate differences on a shared path. The gap view subtracts the time trace of the fastest complete lap, which may trail at an intermediate station. Hiding a trace keeps that reference fixed.

Red indicates estimated braking force exceeding 100 N after accounting for resistance. Green indicates forward acceleration above 0.15 m/s². Other samples show slowing or steady travel. These states are inferred from the solver. In 3D, axle heights combine static ride height with heave and pitch about the CG. The first four models use only the estimates they support. Transient integrates body and wheel motion. Motion 2× exaggerates movement for inspection while numbers and times stay physical model outputs.


## Distance and transient corrections

The original coordinate filter compressed tight bends while the planner continued to count full reference steps. The new filter operates on changes in heading. A two-component closure constraint distributes the endpoint correction over the loop. The line planner scales its objective weights, iteration budget and sector blending distance with station count. A reference map still carries uncertainty even after internal distances agree.

The transient controller anticipates the change in target equilibrium slip over one spatial step using relaxation length times slip gradient. The combined command is bounded at brush saturation. The relaxed slip state still evolves through the original differential law. This represents a driver with path preview. Grip corrections can only reduce available grip when a nearby station has a lower value, with an allowance of 0.005 per meter over 8 m. A 4 m Gaussian transition applied to squared speed can only lower the provisional speed. The solver then reapplies the full forward and backward force constraints. These smoothing distances are numerical assumptions.

The [test suite](validation.md) checks this behavior by independently recovering curvature, distance and energy from replay data. Lap and season optimizers discard candidates that fail runtime limits. The reference and result of an older season study must be recomputed after the solver revision.

## Interactive performance

Each open circuit runs the selected model first in a dedicated browser worker. The route is sent once, and Compare fills in the other models as their laps finish. The circuit screen can prepare those laps after 450 ms of inactivity on devices with more than two logical processors and data saving off. The worker runs the same solver, feasibility checks and line search as the command-line tools. If the browser blocks module workers, the page falls back to the synchronous solver.

A tab retains at most ten lap results for the current route, keyed by the entire car configuration and fidelity. A new page or circuit starts a fresh cache. Dragging a setup slider updates the input immediately and waits for a 95 ms pause before requesting a new calculation. A running job can finish, but only laps matching the latest request are displayed. Playback pauses during a missing primary lap, and export and optimization wait for that lap. A loading row in Compare cannot lead a race or supply a timing curve.

## Wheel headings in replay

The Steer channel gives an equivalent single-track road-wheel angle. Chase, Orbit, Top and the racing-line view convert this to left and right headings about a common turn center. Positive points right, and positive toe turns each wheel inward. Alignment is included from Full car upward. The front wheels steer independently of tire spin and camber. The Chase inset gives the actual angles in degrees, even when Motion 2× enlarges the visual movement.

Point mass has no simulated steering input. Its **Path steer** readout is a visualization of the path curvature using the wheelbase, `atan(L ay / v²)`. It does not add lateral steering dynamics to the point-mass solver.
