# Halden Court: mall navigation demo

A phone-first 3D map of a made-up shopping mall: store search, step-by-step
routes across two levels, and "Find my car". All stores and offers are invented.

**Live demo:** https://ajanovicfaruk.github.io/mall-nav-demo/

## Where to change things

| What | File |
| --- | --- |
| Colours, fonts, corner sizes, wall heights | `src/theme.ts` |
| Stores, promotions, pillars, walkways, places | `src/data/mall.ts` |

## Links for QR codes

Add `#/at/` and a place to the address to set "You are here":

- Places: `main-entrance`, `atrium`, `north-court`, `lift-shops`, `escalator-shops`, `lift-parking`, `escalator-parking`
- Any store, by its id in `src/data/mall.ts`: `#/at/quillmoor`
- Any parking pillar: `#/at/pillar-b3`

## For developers

`npm install`, then `npm run dev`. `npm test` checks search, routing, links and
saved parking. Every push to `main` is tested and published by
`.github/workflows/pages.yml`.
