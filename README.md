# Halden Court: mall navigation demo

A phone-first 3D map of a made-up shopping mall: store search, step-by-step
routes across six levels (three of shops, three of parking) joined by a lift,
escalators and bridges, and "Find my car". All stores and offers are invented.

**Live demo:** https://ajanovicfaruk.github.io/mall-nav-demo/

## Where to change things

| What | File |
| --- | --- |
| Colours, fonts, corner sizes, wall heights | `src/theme.ts` |
| Stores, promotions, pillars, walkways, places | `src/data/mall.ts` |

## Links for QR codes

Add `#/at/` and a place to the address to set "You are here"
(without one, you start at the food terrace on Level 2):

- Places: `main-entrance`, `atrium`, `north-court`, `fashion-gallery` (Level 1), `food-terrace` (Level 2), `bridge-u1`, `bridge-u2`
- Lifts: `lift-u2`, `lift-u1`, `lift-shops` (ground), `lift-parking` (P1), `lift-p2`, `lift-p3`
- Escalators: `escalator-shops` (ground, down), `escalator-parking` (P1, up); otherwise `escalator-FLOOR-up` or `-down`, such as `escalator-u1-up`
- Any store, by its id in `src/data/mall.ts`: `#/at/quillmoor`
- Any parking pillar: `#/at/pillar-b3`. Zones A–D are on P1, E–H on P2, J–M on P3

## For developers

`npm install`, then `npm run dev`. `npm test` checks search, routing, links and
saved parking. Every push to `main` is tested and published by
`.github/workflows/pages.yml`.
