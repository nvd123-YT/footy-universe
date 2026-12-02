# Footy Universe

A persistent, data-driven European football universe simulator.

> **Current status:** foundational implementation in progress. The simulation engine is being built around verified competition rules and replaceable data packs. Do not treat placeholder/demo clubs or unverified domestic rules as real-world data.

## Product goals

- Model all 55 UEFA member associations, their senior domestic pyramids, lower divisions, promotion/relegation and domestic cups.
- Model the UEFA Champions League, Europa League and Conference League from qualifying through finals, including the official cross-competition entry paths.
- Generate fictional player identities and squads using country-specific name pools. Every club starts with a persistent 0–99 base rating.
- Run one continuous, date-based world. Advance one day, simulate the next football date, or fast-forward indefinitely.
- Give players persistent careers: match statistics, development/regression, youth intake, retirement and historical records.
- Provide a global dashboard, news feed, league tables, competition pages, club profiles, player profiles, statistics and a watchable minute-by-minute text commentary feed.

## Technology

- TypeScript domain and simulation engine
- React + Vite desktop-friendly web UI
- Deterministic seeded simulation for reproducible worlds and tests
- Browser persistence for local careers; versioned import/export JSON data packs

## Run

Requires Node.js 20 or newer.

```sh
npm install
npm run dev
npm test
npm run build
```

## Data integrity rules

1. The simulation engine does not invent real-world clubs, league rules, cup entry rounds or UEFA access-list places.
2. Domestic competition data is versioned by season and association. A competition definition records its source, verification date and confidence.
3. Generated player identities are explicitly marked as fictional. Country-specific name pools are used for nationality and birthplace context; generated names are not presented as real people.
4. Club `baseRating` is captured when the world is created and never silently overwritten. Current strength can evolve separately.
5. Save files use a schema version and must migrate without deleting a user's world.

## Project status

The first implementation slice establishes the world/player/club schema, nation registry, competition-format templates, seeded player generator, deterministic match engine, calendar progression, player lifecycle and initial dashboard. Full association-by-association club databases, domestic league/cup rule research, coefficient access lists and deeper match laws are a continuing data and simulation task.

## Sources

- UEFA national associations: https://www.uefa.com/nationalassociations/
- 2026/27 UEFA Champions League regulations: https://documents.uefa.com/r/Regulations-of-the-UEFA-Champions-League-2026/27-Online
- 2026/27 UEFA Europa League regulations: https://documents.uefa.com/r/Regulations-of-the-UEFA-Europa-League-2026/27-Online
- 2026/27 UEFA Conference League regulations: https://documents.uefa.com/r/Regulations-of-the-UEFA-Conference-League-2026/27-Online

Competition regulations change by season; data packs must carry their season and source metadata.
