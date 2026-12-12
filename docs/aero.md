# Aerodynamics in the lap solver

Open [Garage → Aero](https://motorsports-sim.pages.dev/?view=garage&system=aero&model=transient&aero=map) and scrub the lap. Darker cells mean greater floor efficiency. The dot shows front and rear axle clearance. The multiplier is the floor lookup before the separate roll and yaw losses. The force readouts include those losses. The same coefficients feed lap planning, comparisons, setup optimization and CSV export.

**Basic** is the default. It holds aerodynamic balance fixed, estimates floor load from static ride height and uses a quadratic wing drag penalty. **Aero map** changes the operating point throughout a lap. Both are available on Full car + aero and Transient. The simpler models retain base drag. Switching modes invalidates an existing season study. It leaves setup offsets in place.

## How the map works

The [implementation](../public/aero.mjs) uses effective areas in m², with positive downforce. Multiply each area by dynamic pressure, 0.5 × 1.2 × speed² in SI units, to obtain newtons.

- **Floor** uses bilinear interpolation over six front and six rear ride heights from 0 to 100 mm. It loses effectiveness near ground contact and at large clearance. Floor shift moves the table along both axes. Outside the table the values clamp to the edge. Negative physical axle heights disqualify a lap.
- **Wings** gain load with angle, then saturate above 22° and lose some effectiveness near the upper end. Drag includes the body, cooling, profile and high-angle penalties, separate quadratic floor and wing terms, and a roll and yaw term. A reduction in load can reduce induced drag even as flow losses increase.
- **Cornering** uses atan(curvature × wheelbase / 2) as a local flow angle capped at ±8°. Yaw loss sets the percentage reduction of floor load at 5°. Roll losses saturate at 3°. Front downforce share changes with the difference between axle heights, front clearance and flow angle.
- **Full car + aero** estimates spring compression from aero loads and longitudinal weight transfer, then applies one damped correction. **Transient** uses simulated heave, pitch and roll and applies the resulting axle loads to the suspension. Six feedback passes update the speed and force solution. [Convergence checks](validation.md) reject excessive disagreement between map heights and the final suspension motion.

Edit wing efficiency, floor shift in mm, yaw loss and cooling drag area in **Base design**. These stay fixed in a season search. Wing angle, balance and ride heights can change within setup limits. Use `node tools/season-study.mjs 3 --map` or replace 3 with 4 for Transient.

## Evidence and limits

[Nonlinear lap simulation](https://saemobilus.sae.org/papers/impact-non-linear-aerodynamics-racecar-behaviour-lap-time-simulation-2002-01-3332) and [ride height and yaw modeling](https://saemobilus.sae.org/articles/high-fidelity-quasi-steady-state-aerodynamic-model-development-effects-race-vehicle-performance-predictions-2016-01-1589) motivate the map approach. [Diffuser experiments](https://eprints.soton.ac.uk/21757/) motivate reduced efficiency at very low clearance. [NASA's induced drag relation](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/induced-drag-coefficient/) motivates the quadratic wing term.

The grid, response curves, limits and sensitivities are illustrative. No CFD, measured team coefficients, active wing logic, crosswind, wake, aerodynamic lag, free sideslip or floor contact are modeled. The [tests](../tools/aero.test.mjs) check interpolation, symmetry, sensitivity, force scaling at fixed attitude, component totals, model isolation and rejection of a corrupted solution. They cannot establish the true performance of a particular car.
