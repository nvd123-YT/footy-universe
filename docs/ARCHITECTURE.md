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

Real-world association, club, league and domestic cup definitions are external, versioned data. The game rejects duplicate IDs and broken references. Every rule set stores season, source URL and a verification state. Missing rules are not silently presented as facts. The World Builder can generate an explicitly acknowledged provisional baseline from the roster catalogues; its date windows and round-robin assumptions are copied into the data pack and persisted with the created world. Each generated league remains marked provisional until country-specific rules are verified.

## Save compatibility

Career saves are local and versioned. New schema changes require a migration step. Exports should include the random seed and exact competition-data pack versions so deterministic replays remain possible.

## Current known gaps

The current roster catalogue covers 54 UEFA top flights (737 clubs) and a selected set of 30 lower divisions (566 clubs); it is not yet a complete European pyramid. The World Builder can initialize a playable draft from any subset or all of those catalogues, with one-, two- or three-meeting round robins and independent calendar-year/autumn-to-spring schedules. The generated pack explicitly records provisional season windows and missing formats; it does not claim those schedules match the real competitions. Domestic cup catalogues and rules remain incomplete outside the researched Liechtenstein Cup. The 2026/27 UEFA coefficient/access-list data and coefficient calculation are implemented, but the continental league-phase draw is not fully constrained. The league engine supports common split-group round robins, while custom knockout play-offs, unusual home/away calendars, and some promotion/relegation transitions still need explicit implementations. The full Laws of the Game and detailed referee/disciplinary system are also outside the current scope.
