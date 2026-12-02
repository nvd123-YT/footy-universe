# Third-party data and attribution

## Faker locale name data

The offline player-name banks in `src/data/namePools.ts` incorporate locale-specific name lists from [faker-js/faker](https://github.com/faker-js/faker), pinned to upstream commit `de7708b2b38ba934e2715c4d9a23ba39559698c2`.

- License: MIT. The full upstream license notice is included at `licenses/FAKER-MIT.txt`.
- First names: generic and male locale categories.
- Family names: locale surname lists.
- Association coverage: all 55 UEFA association IDs have a separate pool. Where Faker does not provide a dedicated association locale, the pool retains the project's curated national seed names and supplements them with the closest available neighboring-language/regional locale sources.
- The chosen locale sources for each association are exposed in `NATION_NAME_POOLS[nation].sourceLocales`.

These banks are only raw material for fictional generated player identities. They are not a roster of real footballers and are not used to claim that a generated person exists. Generated players remain marked as generated in the save data.
