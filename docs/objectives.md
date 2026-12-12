# How to score a season

Use [Season](https://motorsports-sim.pages.dev/?view=season) to find a setup for every round. Start with **one flying lap per circuit, summed in seconds**. For a decision about a shared car, compare that total with the average percentage change and the worst five rounds. A faster season can hide a loss at a circuit you care about.

## What the optimizer can change

The shared design **d** includes the car hardware, calibration and baseline settings. Each event **i** gets its own vector of setup offsets **uᵢ**. Its simulated lap time **Tᵢ(d, uᵢ)** is in seconds. The [setup limits](engine.md#baseline-and-track-setup) constrain each offset and the resulting absolute setting. Locked offsets stay at zero in the season search.

**Today** the garage sets d. Season holds it fixed and searches the checked setup variables independently for all 24 events. It starts each event at the shared baseline, including when you have already applied a previous study. Each trial uses the selected line mode. The search screens proposals cheaply, then replays finalists at the requested fidelity. The reported times are the best eligible laps found within that search budget. A single-lap Garage search can explore more candidates at one circuit.

With independent setups, the best possible sum is the sum of the individual minima. If a particular setup saves 0.2 s at Monza and has no effect elsewhere, it is worth taking for any positive weight on Monza. A weight of zero leaves that choice unconstrained by the average. The app still searches every round. **Changing weights rescores the results immediately** and leaves the computed setups intact.

**Future shared design search** would repeat the entire season study for each proposed d, then choose d using a season score. This is where weights can change the winner. They also matter if circuits share one setup, the team can bring only a few wing packages, or changes carry a cost. These decisions couple rounds. One approach is to give each candidate the same inner search budget, then spend more trials on the top few designs before making a decision.

## Scores available in Season

For each round let **Bᵢ** be its reference time, **Δᵢ = Tᵢ − Bᵢ** and **rᵢ = 100 Δᵢ / Bᵢ**. Negative deltas are faster. Choose nonnegative raw weights **aᵢ** and normalize them to **wᵢ = aᵢ / Σ aⱼ**. At least one weight must be positive.

| Score | Calculation | What it answers |
| --- | --- | --- |
| Total time, the search objective | Σ Tᵢ | How fast can this car complete one lap at every round? A second has the same value anywhere. |
| Weighted mean change in seconds | Σ wᵢ Δᵢ | How much time does a typical lap save under these priorities? Larger absolute opportunities can dominate. |
| Weighted mean percentage change | Σ wᵢ rᵢ | Is the proportional gain good across the calendar? Saving 0.5 s matters more on a short lap. |
| Worst round | max rᵢ | Which circuit loses the most, or improves the least if all improve? |
| Worst five mean | Average of the five largest rᵢ | How much do the weakest rounds cost on average? This is less sensitive to a single outlier than the maximum. |

Open **Scoring & track weights** to set the raw weights. Both downside scores always include the full calendar, even rounds with zero average weight. The total remains the unweighted sum. **Export JSON** includes the baseline design, event times, offsets, weights, scores, model and line mode. Applied setups and weights are local to the browser tab.

**Keep a common reference when comparing designs.** The app measures setup improvement against each study's own untuned car. A slow design with large tuning gains can still lose to a faster baseline. Compare absolute totals directly. For relative comparisons across designs, take one frozen set of Bᵢ from the reference export and recompute every candidate's rᵢ against it. Use the same model, circuit data, line mode, conditions and search budget.

## Choosing track weights

| Intent | Raw weight aᵢ | Trade-off |
| --- | --- | --- |
| Equal rounds | 1 for every round | Straightforward default. Equal seconds and equal percentages answer different questions. |
| Extra priority | 2 for a target event and 1 elsewhere | In a 24-round calendar that event gets 2/25 of the weight. |
| Race-distance exposure | Scheduled race laps nᵢ | Σ nᵢ Tᵢ is a repeated hot-lap proxy. Divide by Σ nᵢ for a mean lap. Fuel, tire wear, traffic, pits and safety cars need a race model. |
| Equal track families | 1 / number of tracks in the family | Assign each venue to one family using fixed criteria such as time at full throttle or low-speed corner share. Each family has equal total influence. |
| Program priorities | Family share divided among its events | For a 40% high-speed share spread across four tracks, give each 0.10 and spread 0.60 over the remainder. |

Use weights of 1/Bᵢ with **seconds** to obtain the same ranking as equal-weight percentages against a fixed reference. Applying that correction again to percentages counts the short-lap preference twice. Multiplying all raw weights by the same positive factor has no effect on normalized scores.

### A choice that reverses the winner

Two hypothetical rounds have reference laps of 80 s and 120 s. A different **shared car** runs 79.60 s and 120.50 s.

- Its total is 200.10 s. The reference wins by 0.10 s.
- Its mean percentage change is (−0.5000% + 0.4167%) / 2 = **−0.0417%**. The new car wins on that measure.
- Give the short circuit a share p of the seconds score. The new car wins when −0.40p + 0.50(1 − p) < 0, or **p > 55.56%** approximately. Weights of 2 and 1 clear that threshold.
- A rule allowing at most 0.3% loss at any round rejects it because the long lap loses 0.4167%.

## Other objectives for a shared design

These are design options for future studies. The browser currently reports the scores above.

- **Minimax regret.** Compare each Tᵢ with the best feasible time found for that circuit across a fixed pool of designs. Minimize the largest percentage deficit. This favors versatility. Freeze the pool so the target stays comparable.
- **Mean with a loss limit.** Minimize weighted mean percentage change subject to every rᵢ staying below a chosen limit. Alternatively minimize (1 − λ) × mean + λ × worst-five mean, with λ between 0 and 1. Try several values and show the trade-off between typical pace and weak rounds.
- **Geometric mean.** Minimize exp(Σ wᵢ log(Tᵢ/Bᵢ)). This treats ratios multiplicatively. A ratio of 1.02 and its reciprocal cancel with equal weights.
- **Uncertain conditions.** Assign conditional probabilities p(s|i) to scenarios such as a different grip level at each track. Minimize Σ wᵢ Σ p(s|i) Tᵢ,s. Use a single setup across scenarios that cannot be distinguished before setup lock. For downside risk, average the worst 20% of probability mass, splitting a boundary scenario if needed. The app's five-round mean is a simple equal-round diagnostic.
- **Expected points.** Compare predicted finishing positions against a field across race scenarios. This needs competitor pace, reliability, race strategy and an explicit scoring system. Hot laps alone cannot estimate points.

## How to trust a ranking

1. Pick the primary score, reference, limits and weights before running the comparison. Record any restrictions on how many setups or parts may be used.
2. Check all 24 rounds. Flag infeasible laps, incomplete studies and missing data. Never credit a skipped round with zero time. The app blocks applying a study with an over-grip winner.
3. Review individual deltas and offsets, especially repeated settings at the travel limits. Investigate the assumed corridor widths and model sensitivity at the largest gains.
4. Repeat with equal weights, the preferred weights and one family held out at a time. Recheck the leading designs with the transient model, a finer mesh and plausible parameter variation. If the ranking changes, report the trade-off and uncertainty.
