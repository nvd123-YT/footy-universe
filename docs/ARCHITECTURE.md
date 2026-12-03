# Architecture

## Core ownership

- `WorldState` is the serialized source of truth for one infinite career.
- `Association`, `LeagueDefinition` and `CompetitionDefinition` are data-first. Season rules and source metadata are stored with each definition.
- `Club.baseRating` is a persistent 0–99 starting strength assigned at world creation. `currentRating` changes with sporting results, player quality and finances; it never overwrites the baseline.
- `Player` records are generated and explicitly marked as fictional. Ratings use the requested 0–99 scale.
- `Fixture` owns its canonical result. Tables, player statistics, news and competition records are projections derived from played fixtures.

## Simulation services

- Player generator: association-specific given/family name pools; roster composition and player potential.
- Fixture engine: one-to-three-leg round robins, split-phase home allocations, two-leg seeded play-offs and staged domestic cup knockouts.
- Match engine: deterministic minute-step event stream; live viewer and instant simulation use the same state transitions.
- Competition engine: standings, playoff qualification, split-table carry rules and domestic cup round progression.
- UEFA access resolver: per-association domestic league/cup selectors mapped to the 2027/28 base access list; runs against completed calendar-year or autumn-to-spring seasons.
- Lifecycle engine: growth, peak years, decline, retirement and youth intake.
- World engine: advances one calendar day, simulates every fixture due that day, and transitions split-season and calendar-year leagues independently. Player lifecycle and statistics follow the player's club league calendar.

## Data packs

Real-world association, club, league and domestic cup definitions are external, versioned data. The game rejects duplicate IDs and broken references. Every rule set stores season, source URL and a verification state. Missing rules are not silently presented as facts. The World Builder can generate an explicitly acknowledged provisional baseline from the roster catalogues; its date windows and round-robin assumptions are copied into the data pack and persisted with the created world. Each generated league remains marked provisional until country-specific rules are verified.

## Save compatibility

Career saves are local and versioned. New schema changes require a migration step. Exports should include the random seed and exact competition-data pack versions so deterministic replays remain possible.

## Current known gaps

The current roster catalogue covers 54 UEFA top flights (737 clubs) and 49 selected lower divisions (900 clubs); it is not yet a complete European pyramid. The World Builder can initialize a playable draft from any subset or all of those catalogues, with one-to-four-meeting round robins and independent calendar-year/autumn-to-spring schedules. The generated pack explicitly records provisional season windows and missing formats; it does not claim those schedules match the real competitions. Every one of the 55 UEFA associations has a sourced national-cup identity record and a country-specific missing-data list. Eleven cup competitions have structured entrant/round data across ten associations (Liechtenstein Cup, partial Bosnia and Herzegovina Cup, Bulgarian Cup, Serbian Cup, Macedonia Cup, San Marino Coppa Titano, partial FA Cup, Carabao Cup, DFB-Pokal, Coppa Italia and Copa del Rey). The other 45 national cup identities load as research-only records with zero fabricated entrants or fixtures. Lower-tier data covers 16 associations; 36 multi-tier systems still await lower-tier roster imports, Gibraltar and San Marino are single-tier, and Liechtenstein has no domestic league. The 2026/27 UEFA coefficient calculations are implemented. The 2027/28 base domestic access routes are modelled for all 55 associations, but titleholder/EPS rebalancing remains pending and qualifying draw/tie progression still uses a provisional seeding proxy, placeholder date windows and generic league-phase opponents rather than UEFA's final 2027/28 draw procedure. The current 30 country/division format profiles match 33 of 103 catalogued divisions by association, tier and team count: 33 are verified and five provisional; 65 divisions still use the generic round-robin baseline. The league engine supports common split-group round robins, while custom knockout play-offs, unusual home/away calendars, and promotion/relegation transitions still need explicit implementations. The full Laws of the Game and detailed referee/disciplinary system are also outside the current scope.
