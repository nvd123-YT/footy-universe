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
- Lower divisions are still far from complete. The catalog has 50 selected lower divisions/916 club identities across 17 associations, now including Serbia's official 16-club Prva Liga. Gibraltar and San Marino are single-tier men's league systems, while Liechtenstein is cup-only. Of the 52 multi-tier league systems, 17 have at least one lower-tier roster represented and 35 still need lower-tier roster imports; even some represented systems remain incomplete below their top flight.
- All 55 national cup identities are now named and sourced; the remaining work is verifying eligible entrants, preliminary stages, draws, historical results and season-specific progression for most associations.

Roster verification and league-format verification are deliberately separate. `aggregator-provisional` means that a club list is still derived from an aggregated roster feed and has not been independently checked against the first-party participant list; it does not mean the league or its existence is provisional. `formatVerification: provisional` means the league's actual rules or split/tiebreak mechanics are not yet fully confirmed. A verified club list does not mean the simulator has imported the official match-by-match fixture list.

### Remaining user-supplied data request

Please only paste data when you have a complete real entrant list that cannot be independently confirmed after the next association-by-association pass. The most valuable remaining inputs are:
1. Lower divisions and regional tiers that are not exposed as named rosters in available databases.
2. Clubs in a national association whose current season list remains contradictory after checking its federation/league source.
3. Any domestic cup entrant pool or format that the association does not publish clearly.
4. Liechtenstein's cup entrants and season rules (Liechtenstein has no domestic league; its clubs participate in other national league systems).

Do **not** paste every old “missing top division” list yet. The new sources cover much more than the initial audit, and I will first reconcile the remaining top-flight discrepancies.

## National cup coverage

A named national cup record is now present for all 55 UEFA associations. The research register has 20 cups with broad formats researched, 16 with draws and dates found, eight partially sourced, 10 confirmed but missing format details, and one name-only entry. This does **not** mean 55 playable brackets exist: eleven structured cup competitions are now built into the simulator across ten associations (Liechtenstein Cup, Bosnia and Herzegovina Cup, Bulgarian Cup, Serbian Cup, Macedonia Cup, San Marino Coppa Titano, FA Cup from First Round Proper, Carabao Cup, DFB-Pokal, Coppa Italia and Copa del Rey). Entrants, qualifying rounds, draws, match dates/results and UEFA cup-winner routes remain missing for most other associations; see the country-by-country cup audit in `docs/MISSING_DATA_AUDIT.md`.

## Split-phase formats

The 2026/27 league-format audit is recorded separately in [COMPETITION_FORMATS.md](COMPETITION_FORMATS.md). The simulator now has 31 tier-aware country/division format profiles: 33 of 104 divisions match verified profiles, six are provisional and 65 still use a generic selected round-robin baseline. Selected splits, points-carry rules and asymmetric home allocations are implemented, but not every promotion/relegation route or custom play-off.

Verified format profiles determine the declared schedule shape and supported split phases, but do not imply that every official club-by-club fixture list has been imported. The implementation gaps and provisional profiles are itemized at the end of [COMPETITION_FORMATS.md](COMPETITION_FORMATS.md).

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

The application includes a **World Builder** that converts selected catalogue entries into a schema-version-1 `footy-universe-data-pack`. It can load any subset of the 54 top-flight association rosters and optionally all 50 lower-division rosters currently catalogued (737 top-flight club identities and 916 lower-division identities, 1,653 total). Lower-tier coverage is 17 associations populated, 35 multi-tier systems still awaiting lower-tier roster imports, two single-tier systems (Gibraltar and San Marino), and one cup-only association (Liechtenstein). It does not create placeholder league clubs.

The builder offers one-, two-, three- or four-meeting round-robin schedules. Calendar-year top flights use a separate 2026 season clock from the 2026/27 autumn-to-spring leagues. Lower divisions inherit their association's top-flight calendar where their roster entry has no calendar field. The builder requires explicit acceptance of the following draft assumptions:

- calendar-year window: 1 March 2026 to 30 November 2026;
- autumn-to-spring window: 1 August 2026 to 31 May 2027;
- generated fixture ordering is a simple round robin, with no country-specific split, custom play-off, or asymmetric calendar;
- automatic promotion/relegation is not activated in this initial draft;
- league roster confidence follows the roster catalogue's evidence status: official federation/league or official club-directory lists are marked `verified`, while aggregator-derived and secondary-only lists remain `provisional`. League-format confidence is shown separately; a verified roster does not certify its fixture pattern, split rules, season dates or promotion/relegation.

The world can be created directly from the builder, or the data pack can be exported and later imported through the existing data import control. The pack carries an `assumptions` list and an incomplete-coverage manifest so the caveats survive export and are stored with the created world.

### National cup identities for all 55 associations

The repository now includes `src/data/nationalCupResearch.ts`, with the real men's national-cup name, season/calendar basis, source type and URL, a research level, known entrant totals where found, evidence notes, and explicit missing-data items for every UEFA association. Current register levels: 20 entries have format-level research; 17 have draw/calendar evidence; 8 have partial-format evidence; 10 are confirmed as active competitions but lack full rules; none are name-only. "Format-level research" does not mean the entrant names, exact draw and result archive have all been imported.

The World Builder creates named competition records for every selected association. Where the real entrant list and round rules are not imported, the record remains research-only with zero entrants and no fixtures. It does **not** generate arbitrary "National Cup" brackets, pick league clubs as fake entrants, or give a synthetic winner a UEFA place.

### Structured cup competitions currently in the data pack

- **Liechtenstein Cup 2026/27:** 18 distinct senior/reserve entrants, staggered entry into preliminary rounds and quarter-finals, and a Conference League Q1 winner route. The final remains unscheduled because the federation has not published a date. Reserve entrants without a separately sourced Swiss league affiliation remain cup-only.
- **English Carabao Cup 2026/27:** 92 entrants across the Premier League and all three EFL divisions. The official Tranmere Rovers–Rochdale and York City–Crawley Town preliminary pairings are fixed. The remaining entry structure is 70 clubs in Round One, 46 in Round Two and 32 in Round Three; 11 non-European Premier League clubs enter in Round Two and the nine European entrants join in Round Three. Semi-finals are two-legged and the final is 21 March 2027. The EFL's regionalised North/South draw is not yet geo-modelled.
- **FA Cup 2026/27 (partial):** the current playable slice contains the published 40 First Round Proper ties plus the 20 Premier League and 24 Championship clubs joining in the Third Round. This is only 124 of a competition field of more than 700; the earlier six qualifying rounds, the full non-league entrant list and later official draws/results are still absent.
- **DFB-Pokal 2026/27:** all 32 published first-round ties (64 clubs) are represented. Entrant eligibility outside the imported draw and later round-by-round results/draws need continuing verification.
- **Copa del Rey 2026/27:** the 56 first-round ties and all 28 official second-round pairings with their 1–3 December dates are imported, alongside the four Supercopa entrants (116 club identities total). The second-round draw is applied when a simulation produces the same 56 first-round winners; alternate timelines receive a generated draw instead. The round-of-32 draw is scheduled for 4 December 2026 and was not yet published at this 3 December data snapshot.
- **Coppa Italia 2026/27:** a 44-club ranking-based entry ladder with four preliminary ties, the top eight seeds entering in the round of 16 and two-legged semi-finals. The current club ranking and actual remaining pairings/results still need cross-checking against the official bracket.
- **Bosnia and Herzegovina Cup 2026/27 (partial national-stage slice):** all 32 national-stage entrants and all 16 Round-of-32 pairings are loaded, plus the eight Round-of-16 ties, published quarter-final bracket path and two-leg calendar through the 5/12 May final. The earlier municipal/cantonal/entity qualifying competitions are not included, historical results are not preloaded, and semi-final/final pairings are generated from the simulation. Quarter-finals, semi-finals and the final use the 3/1/0 match-points, then goal-difference, then penalties rule. The Bosnian Cup winner receives the 2027/28 Conference League Q2 base route (association rank 38). Sources: [NFSBiH Round-of-32 draw](https://www.nfsbih.ba/en/news/football-m/cup-bih-m/bih-cup-round-of-32-pairings/), [NFSBiH Round-of-16/quarter-final draw](https://www.nfsbih.ba/en/news/football-m/cup-bih-m/bih-cup-round-of-16-and-quarterfinal-pairings-confirmed/), [calendar/rule summary](https://onlinekladionice.ba/gdje-gledati-kup-bih/).
- **Serbian Cup 2026/27:** 36 named national-stage entrants, four FSS preliminary ties, the complete 16-tie Round-of-32 draw and dates, all eight Round-of-16 pairings, and the March/April/May quarter-final, semi-final and final dates are imported. Historical results and upstream territorial cup qualifiers remain missing; later pairings are generated from simulated results. The winner's 2027/28 base route is Europa League Q2 (Serbia rank 24), subject to final UEFA rebalancing. Sources: [FSS preliminary draw](https://fss.rs/parovi-pretkola-kupa-srbije/?script=lat), [Round-of-32 draw](https://fss.rs/poznatri-parovi-1-16-finala-kupa-srbije/?script=cir), [match dates](https://fss.rs/poznati-termini-meceva-1-16-finala-kupa-srbije/?script=cir), [Round-of-16 draw](https://fss.rs/mozzart-bet-kup-srbije-izvuceni-parovi-osmine-finala/?script=lat).
- **Bulgarian Cup 2026/27 (partial):** all 50 named entrants are represented: 36 clubs in 18 preliminary ties (3–4 October) and 14 clubs entering at the 32-team First Round (16–19 October). The 16 First Round ties, eight Round-of-16 ties (11–15 December), quarter-final bracket path (3 March), two-leg semi-final windows (April) and 19 May final are loaded. Still missing: the preceding district/regional qualifying phase for 20 clubs, historical scorelines for the preliminary and First Round, and final 2027/28 UEFA titleholder/EPS rebalancing. Published later pairings are used only when simulated winners match the published bracket. Sources: [BNT draw announcement](https://bntnews.bg/news/zhrebiyat-za-sledvashtite-dve-fazi-ot-turnira-za-kupata-na-balgariya-v-kraya-na-oktomvri-1417742news.html), [detailed cup schedule](https://en.bulgarian-football.com/season-2026-2027/kupa-na-bulgaria.html), [BFU regulations](https://bfunion.bg/uploads/2026-06-24/naredba-za-parvenstavata-26-27.pdf).

The eleven structured cup competitions cover ten associations (England has both the FA Cup and EFL Cup). The other 45 national-cup identities remain research-only records without a playable entrant/bracket structure. Finland's 2026 men's Suomen Cup has now been upgraded to federation-sourced format research: Palloliitto's rules establish a 417-team nationwide knockout with staged entry, but its full team list and actual draw are not imported; registration for the 2027 edition opened on 30 November 2026. The Bosnian Cup is a partial national-stage slice because its upstream district/entity qualifiers are missing; the Bulgarian Cup begins at the named 36-team preliminary stage because its earlier regional qualifiers are missing. The Carabao Cup winner receives England's 2027/28 Conference League play-off base place; the FA Cup winner receives England's Europa League route. The FA Cup, Bosnian Cup and Bulgarian Cup fields are partial, and the 45 remaining national cups are research records only until their entrant data and round structures have been imported. Additional league/regional cups (for example England's FA Vase/Trophy, Scotland's League Cup, and national lower-tier cup systems) are separate competitions and are not all catalogued yet.

### Current country-by-country cup research gaps

The World Builder's cup research panel shows every selected country's actual cup name, the source/evidence, known entrant count, and missing information. Source levels distinguish:
- `complete-format`: official or well-supported format information is available, but the explicit missing-data list can still include entrants, draws and results;
- `draw-and-dates`: at least one official draw or date calendar has been found;
- `format-partial`: important format rules are known but the full rules/entry structure need more work;
- `competition-confirmed`: the competition identity/activity is verified, but detailed rules/entrants are not;
- `name-only`: primary-source research is still required.

For the actual unresolved countries and tasks, see `src/data/nationalCupResearch.ts` and the World Builder's expandable country-by-country audit.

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

## League-format and lower-division coverage audit (3 December 2026)

The catalogue now contains 54 top flights/737 club identities and 50 selected lower divisions/916 club identities (104 divisions, 1,653 club identities total). The lower-division datasets include Serbia's official Prva Liga (16 clubs), both Primera Federación groups, all nine Italian Serie D groups, all five Spanish Segunda Federación 2026/27 groups, and Slovenia's official 2. SNL plus 3. SNL East/West groups.

The World Builder checks each division against 30 tier-aware league-format profiles by association, expected team count and (where required) tier. Across the full catalogue, 33 divisions match a verified profile, five match a provisional profile, and 65 have no matching profile and use the user-selected generic round-robin baseline. This is a format-profile audit, not a claim that all 103 divisions have accurate fixture lists. The exact names and countries are in `docs/MISSING_DATA_AUDIT.md`; the live World Builder exposes the same list and source links.

New verified 2026/27 profiles now cover the English Premier League, German Bundesliga, Italian Serie A, Spanish La Liga and Spanish Segunda División. The league engine still generates its own round-robin pairings rather than loading each official matchday list; the Spanish second division's promotion play-off and lower-level routes are not yet simulated.

The latest verified format additions cover the 2026/27 Belgian, Croatian, Dutch and Polish top flights. Croatia uses four meetings per opponent (36 matchdays), now supported by the fixture engine. Bulgaria's 14-club First Professional League profile is now verified against the BFU 2026/27 regulation: 26 regular rounds, 4/4/6 groups, 6/6/5 follow-up matches, full points carry and the official lower-group home-allocation rule. The Serbian SuperLiga has its unusual 14-club 2026/27 transition split in the data, but remains marked provisional pending complete split-point and post-season UEFA play-off rules. Croatia's ten HNL participants were checked against the HNS federation regulations, replacing its aggregator-only roster status.

Bulgaria's second tier is now represented as an 18-club, tier-two league. The BFU regulations confirm the club count and default double round-robin autumn–spring format, but the club identities come from an API-Football-powered secondary source and should be treated as provisional until federation entrants can be confirmed.

For Spain's five Segunda Federación groups, the RFEF has published group calendars and a 34-round competition structure. Club names are drawn from a secondary post-August group list cross-referenced to the official RFEF PDFs. The simulator currently uses the verified membership/season structure but generates its own round-robin pairings rather than importing every RFEF fixture exactly.

The World Builder also surfaces separate gap categories for national cups, league formats, lower-division coverage and UEFA. Those warnings are persisted with a created world/save and should be read before treating a generated career as a faithful reproduction of the 2026/27 real season.
