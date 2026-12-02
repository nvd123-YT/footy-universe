# 2026/27 club and competition data intake

## Non-negotiable rule

**Do not add fictional, generated or guessed clubs.** Club identities, national competition names and competition formats must be sourced. If a fact is unavailable, leave the field empty and mark the definition provisional, or ask for a user-supplied list.

Player records are generated separately and are always marked as generated.

## 2026/27 sources located

### Public fixture datasets with full team counts declared in the source files

The first-pass audit located complete entrant lists for ten top divisions, plus one additional English tier. The OpenFootball Europe repository exposes these 2026/27 top-flight fixture files:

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

England's OpenFootball repository exposes:
| Association | Competition | Teams declared | File |
|---|---|---:|---|
| England | Premier League | 20 | `2026-27/1-premierleague.txt` |
| England | Championship | 24 | `2026-27/2-championship.txt` |

Source: https://github.com/openfootball/england/tree/master/2026-27

The official Bundesliga clubs page lists all 18 Bundesliga clubs for 2026/27:
- https://www.bundesliga.com/en/bundesliga/clubs

The OpenFootball Europe data repository declares CC0 1.0:
- https://github.com/openfootball/europe/blob/master/LICENSE.md

The listed OpenFootball files are fixture data, not proof that every division or cup in those associations has been covered. Czechia's 240-match and Greece's 182-match files describe their regular seasons, not the subsequent split/play-off stages. Scotland's file declares 198 matches (33 first-phase matches per club) and does not include the full split-phase calendar. Switzerland's file declares 132 matches and stops in February; it is not a full-season fixture list. The club identities are available for all four, but their complete 2026/27 formats and calendars still need validation before these leagues can be simulated accurately.

### Coverage index (not a team list)

Argus' public coverage page reports 2026/27 coverage and club counts for many additional leagues, including two or more tiers in some associations:
- https://argus.football/coverage

The public index reports competition names and club counts but does not expose the complete team identities in the index itself. Do not treat the count as a verified entrant list.

## Team lists still required from the project owner

At the time of this audit, I have independently verified full 2026/27 entrant names for only ten top divisions (Czechia, England, France, Germany, Greece, Netherlands, Portugal, Scotland, Switzerland and Türkiye) and England's Championship. That is not a complete Europe database. The other **45 UEFA top divisions** have not yet been confirmed in a complete 2026/27 source list, and the lower tiers and domestic cup entry pools remain largely unverified.

Please paste the complete 2026/27 participants for:
- The 2026/27 top division club lists for Albania, Andorra, Armenia, Austria, Azerbaijan, Belarus, Belgium, Bosnia and Herzegovina, Bulgaria, Croatia, Cyprus, Denmark, Estonia, Faroe Islands, Finland, Georgia, Gibraltar, Hungary, Iceland, Republic of Ireland, Israel, Italy, Kazakhstan, Kosovo, Latvia, Liechtenstein, Lithuania, Luxembourg, Malta, Moldova, Montenegro, North Macedonia, Northern Ireland, Norway, Poland, Romania, Russia, San Marino, Serbia, Slovakia, Slovenia, Spain, Sweden, Ukraine and Wales.
- Every division below the first tier in all 55 associations, including England's League One and League Two, all National League levels and regional divisions, and all other regional/feeder divisions you want included.
- Full 2026/27 Scottish Premiership post-split fixture format and Swiss Super League format/calendar.
- All domestic cups: name, entry rounds, eligible divisions, byes, seeded pots, two-leg/single-leg rounds, replay rules, extra-time/penalties rules and final venue.
- Any league with split phases, championship/relegation groups, promotion playoffs, regional groups or non-standard numbers of rounds not already covered by an exact rule source.

The user's pasted lists will be treated as a project data source and kept distinct from independently sourced data. The data manifest will record that the list was user supplied.

## Recommended paste format

Use one block per division. Names only are sufficient to create the canonical club identities; optional city/stadium fields can be added later.

```text
Association: <association>
Season: 2026/27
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
