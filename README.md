# Footy Universe

A persistent European football universe simulator.

**There are no fictional or placeholder clubs in this project.** A world starts without a club database and becomes playable only after real club identities and season-specific competition data are loaded. Players and squads are generated; clubs and competition structures are not.

## Core goals

- All 55 UEFA member associations, domestic league pyramids, lower divisions, promotion/relegation and domestic cups.
- UEFA Champions League, Europa League and Conference League, from their association-coefficient access lists and qualifying rounds through finals.
- Procedurally generated player identities using 55 offline association-specific name pools. The current banks include 22,502 given-name entries and 28,237 family-name entries (at least 100 given names and 94 family names per association); player current ability and potential use a 0–99 scale.
- A persistent base rating from 0–99 for every real club, stored separately from its evolving current rating.
- An infinite shared calendar with one-day advance, next-matchday simulation and fast-forward.
- Player growth, decline, retirement, youth intake, career records, match statistics and news.
- Global dashboard, competition pages, club/player profiles, tables, statistics and a live text match centre.

## Technology

TypeScript simulation engine, React + Vite interface, deterministic match simulation and local versioned world saves.

## Run

Requires Node.js 22.12 or newer.

```sh
npm install
npm run dev
npm test
npm run build
```

## Data integrity

- Real-world club identities are required; the app never fills missing league slots with invented clubs.
- Each league definition stores its association, tier, team count, season dates, format, promotion/relegation/play-off rules, source URL and verification status.
- Clubs can omit unverified city/stadium details instead of receiving guessed information.
- Generated players are explicitly marked as fictional.
- A club's `baseRating` is assigned once when a data pack is loaded. `currentRating` can evolve independently.
- Saves are schema-versioned and do not overwrite the original source packs.

## Data coverage and remaining work

The 2026/27 data intake audit is in [docs/DATA_INTAKE.md](docs/DATA_INTAKE.md). Browseable research catalogues are included under `data/catalog/`: 54 top-flight association rosters (737 clubs), 49 selected lower-division rosters (900 clubs) across 16 associations; 36 multi-tier systems still need lower-tier imports, Gibraltar and San Marino are single-tier, and Liechtenstein is cup-only, the Liechtenstein Cup entrants, and a 2026/27 UEFA coefficient snapshot. The national-cup research register identifies the real men's national cup for all 55 UEFA associations, records source confidence and lists gaps per country. The Club database screen lets you inspect and search these lists. The new **World Builder** can assemble selected catalogues into a playable draft world or export a reusable JSON data pack. It supports all 54 league catalogues, optional inclusion of the 49 selected lower divisions, separate calendar-year versus autumn-to-spring seasons, and a national-cup record for every UEFA association. The catalogue now has 30 tier-aware country/division format profiles: 33 of the 103 divisions match verified profiles, five match provisional profiles, and 65 still use a user-selected generic round-robin baseline. Roster confidence is separate from league-format confidence: 31 of the 54 top-flight lists now have official federation/league or official-club-directory sourcing, while 23 remain provisional (including Russia's UEFA-suspended list). Official-source status is recorded individually in `data/catalog/top-flight-rosters-2026.json`. An official format/calendar link does not automatically verify every club identity. Even a verified format profile does not mean official match-by-match fixtures have been imported; the engine still generates pairings for most leagues.

The current implementation includes the 55-association registry, generated name pools, strict club/league/cup data-pack validation, 0–99 club/player ratings, one-to-four-leg round robins, researched split-group league profiles for selected countries, independent calendar-year and autumn-to-spring season rollovers, league tables, a deterministic live match feed, generated player squads, player lifecycle, news, local save import/export, UEFA association coefficients, and a 2027/28 base access-list resolver that assigns domestic league and cup places once national seasons finish, including England's Carabao Cup winner's Conference League play-off slot. A UEFA qualification page shows the current assignments and all 55 associations' base places.

Still to implement: verified 2026/27 season dates and country-specific league rules for the remaining catalogue entries; wider lower-tier coverage; more domestic cup entrant lists, official draws and progression beyond the eleven structured cup competitions across ten associations (Liechtenstein Cup, partial Bosnia and Herzegovina Cup, Bulgarian Cup (50 entrants; earlier regional qualifiers missing), Serbian Cup (36 national-stage entrants), Macedonia Cup (31 entrants through the Round of 16), partial FA Cup, Carabao Cup, DFB-Pokal, Coppa Italia and Copa del Rey); the 45 other national cup entrant/draw datasets; exact regionalised EFL draws; validation and refinement of UEFA qualifying paths, seeding and league-phase draw constraints; final 2027/28 titleholder and European Performance Spot rebalancing; automatic season-by-season UEFA access-list refresh and live coefficient updates; transfers/contracts; deeper match laws and substitutions; and historical world records. The other 45 national cups are represented by their real competition names, sourced evidence and explicit missing-data lists; they have no fabricated entrant lists or fixtures. The new split/calendar engine is under active validation and is not yet release-ready.

## UEFA 2026/27 regulation sources

- [Champions League regulations](https://documents.uefa.com/r/Regulations-of-the-UEFA-Champions-League-2026/27-Online)
- [Europa League regulations](https://documents.uefa.com/r/Regulations-of-the-UEFA-Europa-League-2026/27-Online)
- [Conference League regulations](https://documents.uefa.com/r/Regulations-of-the-UEFA-Conference-League-2026/27-Online)
- [UEFA national associations](https://www.uefa.com/nationalassociations/)

Competition regulations and association access lists change each season. Every imported data pack must record the applicable season and exact source URLs.
