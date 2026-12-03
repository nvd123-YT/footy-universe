# 2026/27 club and competition data intake

Research snapshot: 2026-12-02.

## Non-negotiable rule

**Do not add fictional, generated or guessed clubs.** Club identities, national competition names and competition formats must be sourced. If a fact is unavailable, leave the field empty and mark the definition provisional, or ask for a user-supplied list.

Player records are generated separately and are always marked as generated.

## Second-pass research: broader roster sources

The original audit identified 10 top divisions and the English Championship. A broader second pass found useful season-by-season roster databases, so the old instruction to paste 45 national top-flight lists is no longer accurate.

### FootballDatabase

https://footballdatabase.com

FootballDatabase has dedicated 2026/27 league-table pages with named clubs, match counts, standings and results. It is useful for checking whether a current-season entrant list and competition phase are visible, rather than relying only on a declared club count. Examples inspected during this pass:

- Denmark Superligaen 2026/27: https://footballdatabase.com/league-scores-tables/denmark-superliga-2026-2027
- Cyprus 1st League Phase A 2026/27: https://footballdatabase.com/league-scores-tables/cyprus-1-division-2026-2027

The Cyprus page is already showing a distinct “Phase A” standings table and all 14 participant clubs. Treat FootballDatabase as a valuable independent roster/results cross-check, not the primary authority for rule changes: the federation or league competition regulations should decide the format.

### Citizen of Nowhere — Football Leagues of the World

https://rankings.citizenofnowhere.org/football/world-leagues?p-moves=2

This database exposes named top-division rosters for **54 European countries**. Its methodology says league rosters come from API-Football and are refreshed nightly; club identity matching uses API-Football IDs, falling back to names, and doubtful matches wait for human review. It identifies Liechtenstein as the UEFA association with no domestic league data in its tracker.

This is a major discovery source for the national club lists and can replace the earlier 45-country paste request as the starting point. It is **not safe to bulk-import all 54 lists without checks**: the same page contains both calendar-year competitions (for example, 2026) and autumn-to-spring seasons (2026-27), and there are visible count/list anomalies. Every list still needs season-aware validation against federation, league, FootballDatabase or another independent source.

Known inconsistencies found during this pass:
- Finland: the API-derived roster page showed 13 entries, while FootballDatabase and the official 2026 Veikkausliiga data show 12.
- Sweden: the API-derived page showed 18 entries; official federation documentation for the 2026 Allsvenskan identifies 16 clubs.
- Estonia and Lithuania: the API list and the Argus coverage index disagree on the number of entrants.
- Hungary: the API page has an obvious season-year text error (“2286-87”).
- Republic of Ireland, Iceland, Norway, Finland, Sweden, Georgia, Kazakhstan, Belarus, Moldova, Lithuania and Latvia run calendar-year seasons in the data sources; those need the correct 2026 competition season label, not an invented 2026/27 season.

### Argus Football coverage

https://argus.football/coverage

Argus reports coverage for many lower tiers as well as top divisions (its index advertises 116 leagues across 82 countries). The publicly visible coverage index is useful to discover competition names and team counts, but it does not expose all club identities in its index. A count is not an entrant list, and counts from different indexes sometimes disagree. Use it to identify further data targets, then obtain actual club names from league/federation pages or a roster database.

## Structured fixture data already found

### OpenFootball Europe

The OpenFootball Europe repository exposes 2026/27 top-flight fixture files for:

| Association | Competition | Teams declared | File |
|---|---|---:|---|
| Czechia | First League | 16 | `czech-republic/2026-27_cz1.txt` |
| France | Ligue 1 | 18 | `france/2026-27_fr1.txt` |
| Greece | Super League | 14 | `greece/2026-27_gr1.txt` |
| Netherlands | Eredivisie | 18 | `netherlands/2026-27_nl1.txt` |
| Portugal | Primeira Liga | 18 | `portugal/2026-27_pt1.txt` |
| Scotland | Premiership | 12 | `scotland/2026-27_sco1.txt` |
| Switzerland | Super League | 12 | `switzerland/2026-27_ch1.txt` |
| Türkiye | Süper Lig | 18 | `turkey/2026-27_tr1.txt` |

Source repository: https://github.com/openfootball/europe

### OpenFootball England

| Association | Competition | Teams declared | File |
|---|---|---:|---|
| England | Premier League | 20 | `2026-27/1-premierleague.txt` |
| England | Championship | 24 | `2026-27/2-championship.txt` |

Source: https://github.com/openfootball/england/tree/master/2026-27

The official Bundesliga clubs page lists all 18 Bundesliga clubs for 2026/27:
https://www.bundesliga.com/en/bundesliga/clubs

OpenFootball Europe declares CC0 1.0:
https://github.com/openfootball/europe/blob/master/LICENSE.md

These files help provide fixtures and named participants, but fixture files are not proof that all tiers, cups or the final phases of split leagues are covered.

## Team-list coverage and what is still needed

The current state is now:

- **54 UEFA-country top-flight roster candidates** are visible in the broad Citizen of Nowhere roster index; Liechtenstein has no domestic league in that source.
- Named 2026/27 rosters can be independently cross-checked in FootballDatabase for leagues with active season pages.
- Several 2026/27 lists and formats are independently confirmed by official federation/league pages, including Albania, Austria, Cyprus, Czechia, Scotland, Serbia and Switzerland.
- The previous 45-country paste list should not be used as the current to-do list.
- Lower divisions are still far from complete. Some sources expose selected second and third tiers (for example England, Austria, Belgium and Portugal), but the complete 55-association pyramid and regional tiers are not yet verified.
- All national cups still require actual competition identities, eligible entrants and season-specific formats.

### Remaining user-supplied data request

Please only paste data when you have a complete real entrant list that cannot be independently confirmed after the next association-by-association pass. The most valuable remaining inputs are:
1. Lower divisions and regional tiers that are not exposed as named rosters in available databases.
2. Clubs in a national association whose current season list remains contradictory after checking its federation/league source.
3. Any domestic cup entrant pool or format that the association does not publish clearly.
4. Liechtenstein's cup entrants and season rules (Liechtenstein has no domestic league; its clubs participate in other national league systems).

Do **not** paste every old “missing top division” list yet. The new sources cover much more than the initial audit, and I will first reconcile the remaining top-flight discrepancies.

## Split-phase formats

The 2026/27 split-phase audit is recorded separately in [COMPETITION_FORMATS.md](COMPETITION_FORMATS.md). It covers eleven leagues with documented multi-stage structures. Some phase rules are sourced from official federation/league material; other entries are explicitly provisional until the primary season regulation is obtained.

Important: identifying a split format online does not mean the current simulator can already schedule it correctly. The current engine still generates generic round-robin fixtures and only stores limited split metadata. See the implementation gap at the end of [COMPETITION_FORMATS.md](COMPETITION_FORMATS.md).

## Recommended paste format

Use one block per division. Names only are sufficient to create the canonical club identities; optional city/stadium fields can be added later.

```text
Association: <association>
Season: 2026/27 (or 2026 for calendar-year leagues)
Division: <official division name>
Tier: <number>
Teams: <expected number>
Promotion: <places / playoff description>
Relegation: <places / playoff description>
Format: <matches/rounds/splits>
Source: <official link or "user supplied">

<club 1>
<club 2>
<club 3>
...
```

For a cup, provide every eligible club or the entry eligibility rules, and every round's entry/bye rules. Do not paste squad/player names; player squads are generated automatically.

The user's pasted lists will be treated as a project data source and kept distinct from independently sourced data. The data manifest will record that the list was user supplied.


## Catalogue world builder (implemented 2 December 2026)

The application now includes a **World Builder** screen that converts selected catalogue entries into a schema-version-1 `footy-universe-data-pack`. It can load any subset of the 54 top-flight association rosters and optionally all 30 lower-division rosters currently catalogued (737 top-flight club identities and 566 lower-division identities in total). It does not create placeholder clubs.

The builder offers one-, two- or three-meeting round-robin schedules. Calendar-year top flights use a separate 2026 season clock from the 2026/27 autumn-to-spring leagues. Lower divisions inherit their association's top-flight calendar where their roster entry has no calendar field. The builder requires explicit acceptance of the following draft assumptions:

- calendar-year window: 1 March 2026 to 30 November 2026;
- autumn-to-spring window: 1 August 2026 to 31 May 2027;
- generated fixture ordering is a simple round robin, with no country-specific split, custom play-off, or asymmetric calendar;
- automatic promotion/relegation is not activated in this initial draft;
- all generated league definitions are marked `provisional`.

The world can be created directly from the builder, or the data pack can be exported and later imported through the existing data import control. The pack carries an `assumptions` list and an incomplete-coverage manifest so the caveats survive export and are stored with the created world.

### Playable domestic cups

- **Liechtenstein Cup 2026/27:** 18 distinct senior/reserve entrants, staggered entry into preliminary rounds and quarter-finals, and a Conference League Q1 winner route. The final remains unscheduled because the federation has not published a date. Reserve entrants without a separately sourced Swiss league affiliation remain cup-only.
- **English Carabao Cup 2026/27:** 92 entrants across the Premier League and all three EFL divisions. The official Tranmere Rovers–Rochdale and York City–Crawley Town preliminary pairings are fixed. The remaining entry structure is 70 clubs in Round One, 46 in Round Two and 32 in Round Three; 11 non-European Premier League clubs enter in Round Two and the nine European entrants join in Round Three. Semi-finals are two-legged and the final is 21 March 2027. The EFL's regionalised North/South draw is not yet geo-modelled; later round pairings are generated as seeded simulated draws rather than reproducing the real draw.

The EFL Cup winner is assigned the English Conference League play-off base place for 2027/28. England's FA Cup is not yet catalogued, so its separate Europa League cup-winner place remains unassigned rather than being invented. The same rule applies to any missing national cup: no cup winner or substitute is fabricated. Wider lower-league pyramids, verified season dates, more country-specific league formats, and all other domestic cups still need sourced data and specific engine support.

Sources:
- EFL, 23 June 2026, Round One draw details and confirmed preliminary pairings: https://www.efl.com/news/2026/june/23/carabao-cup-round-one-draw-details-confirmed/
- EFL, 29 July 2026, preliminary round and 2026/27 format: https://www.efl.com/news/2026/july/29/carabao-cup-preliminary-round--all-you-need-to-know/
- EFL, 6 August 2026, competition format and round dates: https://www.efl.com/news/2026/august/06/carabao-cup-2026-27---key-information-/
- Premier League, 22 March 2026, Conference League play-off route for EFL Cup winner and league-place replacement: https://www.premierleague.com/en/news/4580801
- UEFA Conference League 2026/27, Article 3.03: https://documents.uefa.com/r/Regulations-of-the-UEFA-Conference-League-2026/27/Article-3-Entries-for-the-competition-Online


## UEFA 2027/28 base access list and domestic qualification (2 December 2026)

The application includes the 2027/28 base access allocation for all 55 UEFA associations. UEFA Circular Letter No. 54/2026 (published 9 September 2026) establishes the base access list from the five-season association ranking at the end of 2025/26. The application models each published league-position and domestic-cup selector, entry stage, qualifying round and Champions/League/Main path. The resolver waits until the relevant national top-flight season is fully played, then assigns the domestic UEFA places to the next season. It understands calendar-year rollovers separately from autumn-to-spring rollovers and avoids duplicate entries when a cup winner has already qualified from the league.

The current access screen and resolver are deliberately labelled **provisional base access**. The 2026/27 season still determines two European Performance Spots and the Champions League, Europa League and Conference League titleholder places for 2027/28; those additions and the corresponding UEFA rebalancing are not yet calculated. The engine assigns national places but does not yet run the full UEFA qualifying draws, two-leg ties, draw seeding or inter-competition elimination transfers.

Sources:
- UEFA Circular Letter No. 54/2026, “Men's international match calendar and access list for the 2027/28 season”: https://www.uefa.com/news-media/documents/circular-letters/
- Detailed rendering of the provisional base places and their entry stages, based on the circular letter: https://fortheleague.com/rankings/places
- UEFA Champions League 2026/27 Article 3: https://documents.uefa.com/r/Regulations-of-the-UEFA-Champions-League-2026/27/Article-3-Entries-for-the-competition-Online
- UEFA Europa League 2026/27 Article 3: https://documents.uefa.com/r/Regulations-of-the-UEFA-Europa-League-2026/27/Article-3-Entries-for-the-competition-Online
- UEFA Conference League 2026/27 Article 3: https://documents.uefa.com/r/Regulations-of-the-UEFA-Conference-League-2026/27/Article-3-Entries-for-the-competition-Online
