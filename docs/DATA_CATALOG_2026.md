# European club data catalog

Research snapshot: 2 December 2026.

## Current top-flight coverage

The catalog contains **54 domestic top-flight candidates from 54 UEFA associations**, with **737 club entries**. Liechtenstein is intentionally excluded from domestic leagues because it has no league pyramid of its own; it is represented by the Liechtensteiner Cup.

The club entries are split by their actual season calendar:
- Calendar-year 2026: Belarus, Estonia, Faroe Islands, Finland, Georgia, Iceland, Kazakhstan, Latvia, Lithuania, Norway, Republic of Ireland and Sweden.
- 2026/27 split-season: the remaining 42 league associations.

Every entry has an expected team count and an actual list count. All 54 candidate lists match their published source count. **This does not mean every one is independently verified by its federation.** Lists marked aggregator-provisional came from the Citizen of Nowhere/API-Football roster index; lists with a verification URL were cross-checked against federation or league material where available. Treat provisional identities and season assignments as candidates until confirmed against official entry lists. Known cases that were corrected rather than copied from the aggregator include Finland (12), Sweden (16), Estonia (10), Latvia (10), Lithuania (10), Wales (16), Republic of Ireland (12), and Moldova (8).

### Important special cases

- **Liechtenstein:** cup-only. Its 2026/27 Cup catalog includes 18 named entrants, with reserve sides represented separately. The winner is entitled to a UEFA Conference League qualifying place for 2027/28; the exact entry round must follow the relevant UEFA access list.
- **Russia:** domestic top-flight teams are retained, but Russian clubs remain suspended from UEFA competition and must not be assigned European places while the suspension is in force.
- **Calendar-year leagues:** the 12 associations listed above use a 2026 competition season. Do not generate a synthetic 2026/27 league label for them.

## Lower divisions

The current roster catalogue includes **49 selected lower-division rosters with 900 club identities** across 16 associations. Coverage includes England down to regional level 7; Germany through 3. Liga; both Primera Federación groups and all five Segunda Federación groups in Spain; all nine Italian Serie D groups; and selected second/third tiers in France, Portugal, Switzerland, the Netherlands, Denmark, Austria, Greece, Scotland, Czechia, Bulgaria and Romania. Slovenia now has official club lists for 2. SNL (16 clubs) and 3. SNL East/West (14 clubs each).

Lower tiers are a coverage sample, not a complete pyramid. Seventeen associations have at least one lower-division roster represented; 35 multi-tier league systems still need their first lower-tier roster import. Gibraltar and San Marino have single-tier men's league systems, and Liechtenstein is cup-only with no domestic league. The represented associations may themselves have additional missing tiers. The Romanian Liga II list additionally needs source-level identity reconciliation. Any list that later fails team identity or expected-count validation must be removed from an active import rather than padded with invented clubs.

## UEFA association coefficients

The coefficients catalog stores:
1. The official rank order used for the 2026/27 access list (based on association coefficients at the end of 2024/25, covering 2020/21–2024/25).
2. A separately labelled all-55 secondary live snapshot for the rolling 2022/23–2026/27 period.
3. The official UEFA current-season top-ten table captured on 26 November 2026.

Do not mix those snapshots: the 2026/27 access-list rank is fixed, while the rolling live coefficient changes with European results. The all-55 numeric snapshot from FutSkor is secondary and can lag the UEFA table.

The calculation engine is in `src/engine/coefficients.ts`. It covers match points, qualifying/play-off weighting, single-leg adjustments, 2026/27 league-phase and progression bonuses, association averages, five-year totals, and the latest-season tie-break.

## Files

- `data/catalog/top-flight-rosters-2026.json`
- `data/catalog/lower-division-rosters-2026.json`
- `data/catalog/liechtenstein-cup-2026-27.json`
- `data/catalog/uefa-association-coefficients-2026-27.json`
- `src/engine/coefficients.ts`
- `src/CoefficientPage.tsx`

## Important playability limitation

The roster catalogs preserve the correct season per association and keep cup-only teams separate, but they are **not yet merged into a playable WorldState**. The current simulator still uses one shared season clock, ordinary round-robin fixtures and limited split metadata. It must be upgraded to support per-league season calendars, multi-stage splits, carried/halved points, asymmetric match counts, regional divisions and cup-only/ reserve teams before the entire catalog can be safely activated. This prevents a data import from creating a misleading simulated season.

## Sources

- Citizen of Nowhere roster index: https://rankings.citizenofnowhere.org/football/world-leagues
- FootballDatabase: https://footballdatabase.com
- Official UEFA coefficient rules: https://www.uefa.com/nationalassociations/uefarankings/country/seasons/?year=2027
- Official 2026/27 men's access list: https://www.uefa.com/nationalassociations/uefarankings/accesslist/allcompetitions/
- Full 55-country secondary coefficient snapshot: https://www.futskor.com/coefficients
- Liechtenstein Cup official schedule: https://www.lfv.li/nationale-wettbewerbe/interum-fl-cup/spielplan-2026/2027
- Liechtenstein Cup winner's European route: https://www.lfv.li/breitenfussball/vereinsfussball/erwachsenenfussball
