# Architecture

## Core ownership

- `WorldState` is the serialized source of truth for one infinite career.
- `Association`, `LeagueDefinition` and `CompetitionDefinition` are data-first. Season rules and source metadata are stored with each definition.
- `Club.baseRating` is a persistent 0–99 starting strength assigned at world creation. `currentRating` changes with sporting results, player quality and finances; it never overwrites the baseline.
- `Player` records are generated and explicitly marked as fictional. Ratings use the requested 0–99 scale.
- `Fixture` owns its canonical result. Tables, player statistics, news and competition records are projections derived from played fixtures.

## Simulation services

- Player generator: association-specific given/family name pools; roster composition and player potential.
- Fixture engine: round robin, two-leg knockout and competition-specific scheduling.
- Match engine: deterministic minute-step event stream; live viewer and instant simulation use the same state transitions.
- Competition engine: standings, playoff qualification and promotion/relegation resolution.
- Lifecycle engine: growth, peak years, decline, retirement and youth intake.
- World engine: advances one calendar day, simulates every fixture due that day, and transitions split-season and calendar-year leagues independently. Player lifecycle and statistics follow the player's club league calendar.

## Data packs

Real-world association, club, league and domestic cup definitions are external, versioned data. The game will reject duplicate IDs and broken references. Every rule set must include season, source URL, verification date and a verification state. Missing rules are shown as unverified instead of silently filled with generic assumptions.

## Save compatibility

Career saves are local and versioned. New schema changes require a migration step. Exports should include the random seed and exact competition-data pack versions so deterministic replays remain possible.

## Current known gaps

This foundation does not yet contain the full real club inventory, every association's lower-tier divisions, every domestic cup draw rule, UEFA's full annual access list/coefficient calculation, a fully constrained UEFA league-phase draw, or the complete Laws of the Game. Those are data and feature milestones, not hidden claims of completion.
