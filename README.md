# MusicFest Guide

Music festivals around the world, from classical, jazz and folk to Indian classical: where each is held, when it usually happens, since when, and which have ended. Free, no tracking, works offline.

**Live:** https://omshivaprakash.github.io/musicfest-guide/

A sister of [FilmFest Guide](https://github.com/omshivaprakash/filmfest-guide) and [LitFest Guide](https://github.com/omshivaprakash/litfest-speaker-guide), built the same way: a static site at the repository root, served by GitHub Pages from `main`.

## What is in it
- **Overview, On now, Numbers, Notable festivals, Data**: the home tabs.
- **Festivals**: search and filter by kind of music, region, country, state and city.
- **Calendar**: on now and coming next. Only usual months are used (Wikidata's month of the year, a clear majority of past editions, or the Wikipedia intro), always labelled "usually". No date is ever guessed.
- **Map**: festivals still held, by country.
- **No longer held**: festivals Wikidata records as ended, by kind of music.
- Interface labels in Kannada and Hindi (beta), as in the other guides.

## Data
| Path | What | Refreshed |
|---|---|---|
| `data/festivals/festivals.json` | Every Wikidata item that is a music festival or one of its kinds, with place, kinds of music, usual month, years and status | weekly, `festivals.yml` (Mondays 02:41 UTC) |
| `data/festivals/about.json` | English Wikipedia opening sentences, loaded when a festival is opened | weekly |
| `data/festivals/logos/` | Logos from Wikimedia Commons, 60 new per run | weekly |
| `data/announced/announced.json` (optional) | Hand-checked dates of current editions, same shape as FilmFest Guide | by hand |

The extractor is `tools/extractors/festivals/extract.py`, adapted from FilmFest Guide's world-festivals extractor. Hand corrections (usual months and places Wikidata lacks) are in its `HAND` table. Adding an extractor: a caller workflow that uses `.github/workflows/extract.yml` plus a row in `sync.json`.

Check everything with `node check.mjs`.

## Licence
Code: MIT (`LICENSE`). Data: CC BY 4.0 (`LICENSE-DATA.md`); the Wikidata list is CC0, Wikipedia text CC BY-SA 4.0, and logos keep their own licences.
