# Real-world data packs

No real club records are bundled in this directory yet. This is intentional: the game will not contain invented or placeholder clubs.

Import files use the `footy-universe-data-pack` JSON structure defined by `WorldDataPack` in `src/domain/types.ts`.

A valid pack must include:
- exact association IDs from `src/data/associations.ts`;
- unique real club IDs and names;
- every club assigned to exactly one real league division;
- exact 2026/27 entrant counts and division structures;
- season start/end dates and the applicable competition format;
- promotion, relegation and playoff rules;
- a source manifest with source URLs, access dates and licenses.

Club city and stadium are optional. If they are not sourced, leave them out.

A club's base rating is optional. When omitted, the world generator assigns a deterministic 0–99 starting rating from the club's division tier and world seed, then stores it permanently in the save. This rating is a game estimate, not a claim about an official rating.

The import validator rejects:
- missing club records;
- clubs assigned to multiple leagues;
- wrong association/division assignments;
- duplicate IDs;
- unsupported ratings;
- data without sources.
