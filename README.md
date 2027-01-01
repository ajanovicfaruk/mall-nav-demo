# Mall navigation demos

A phone-first 3D map with two made-up shopping malls to choose from: store search, step-by-step
routes across six levels (three of shops, three of parking) joined by a lift,
escalators and bridges, and "Find my car". All stores and offers are invented.

1. **Halden Court**, compact: https://ajanovicfaruk.github.io/mall-nav-demo/
2. **Skerrow Mile**, 48 by 240 m (1:5), shops between parking below and above: https://ajanovicfaruk.github.io/mall-nav-demo/#/long
3. **Test building** (White Lines), about 168 by 175 m, a simplified tracing of a real design by Archimatika ([source](https://www.behance.net/gallery/259774693/WHITE-LINES)); store names and parking layout are invented: https://ajanovicfaruk.github.io/mall-nav-demo/#/white

Tap the mall's name in the app to switch.

## Where to change things

| What | File |
| --- | --- |
| Colours, fonts, corner sizes, wall heights | `src/theme.ts` |
| Halden Court: stores, promotions, pillars, walkways | `src/data/halden.ts` |
| Skerrow Mile: the same | `src/data/skerrow.ts` |
| Test building: outlines, stores, voids, lifts and escalators in metres on the drawing | `src/data/whitelines.ts` |
| Which demos are offered | `src/data/malls.ts` |

## Links for QR codes

Add `#/at/` and a place to the address to set "You are here"
(without one, you start at the food terrace on Level 2):

- Places: `main-entrance`, `atrium`, `north-court`, `fashion-gallery` (Level 1), `food-terrace` (Level 2), `bridge-u1`, `bridge-u2`
- Lifts: `lift-u2`, `lift-u1`, `lift-shops` (ground), `lift-parking` (P1), `lift-p2`, `lift-p3`
- Escalators: `escalator-shops` (ground, down), `escalator-parking` (P1, up); otherwise `escalator-FLOOR-up` or `-down`, such as `escalator-u1-up`
- Any store, by its id in the mall's file: `#/at/quillmoor`
- Any parking pillar: `#/at/pillar-b3`. Zones A–D are on P1, E–H on P2, J–M on P3

For Skerrow Mile, use `#/long/at/` instead, such as `#/long/at/pillar-s1`,
`#/long/at/west-entrance-1`, `#/long/at/bridge-south` or `#/long/at/lift-3-l2` (lift group 3, Level 2). Floors are `b1`, `g`, `l1`, `l2`, `l3`, `roof`.

For the test building, use `#/white/at/`, such as `#/white/at/north-entrance`, `#/white/at/cinema-foyer` or `#/white/at/pillar-f3`. Floors are `p2`, `p1`, `l1`, `l2`, `l3`.

## For developers

`npm install`, then `npm run dev`. `npm test` checks search, routing, links and
saved parking. Every push to `main` is tested and published by
`.github/workflows/pages.yml`.
