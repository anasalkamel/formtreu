# FormTreu

Your knitting gauge does not match the pattern. Stitch counts are easy to convert, but "decrease 1 stitch every 8th row, 6 times, then every 6th row, 8 times" is not: rounding each number can give the sleeve another slope. FormTreu converts the shaping itself and writes a new instruction, row by row.

![The sleeve example, converted](docs/screenshot.png)

German and English. Made for sleeves, armholes, necklines and raglan.

## Try it

Download `release/FormTreu.html` and open it in a browser. An example is loaded at the start; enter your own gauge and the numbers from your pattern. It is one file. It makes no network requests; a content security policy blocks them. Your last entries are kept in that browser only.

## How it works

1. The shaping of the pattern is a staircase edge, measured in millimetres.
2. `core.js` searches instructions in the new gauge and measures how far each new edge is from the old one, sideways or in height.
3. It prefers a steady rhythm. It suggests a more complicated one only when that is closer to the old shape, and shows the distance.

"None closer" holds only within the forms it searches: a steady rhythm or two neighbouring rhythms in turn, with the step sizes shown on the page.

In a simulation with 5 made-up typical shapings and 35 gauge differences, the median distance to the designed edge was:

| Shaping | Pattern numbers unchanged | Each number rounded | FormTreu |
| --- | --- | --- | --- |
| Raglan | 15.1 mm | 15.1 mm | 4.1 mm |
| Sleeve | 26.7 mm | 26.9 mm | 4.1 mm |
| V neck | 14.0 mm | 14.4 mm | 4.1 mm |
| Waist | 14.0 mm | 8.8 mm | 4.1 mm |
| Armhole | 5.7 mm | 5.7 mm | 3.1 mm |

These are calculated edges, not knitted ones.

## Tests

| Command | What it does |
| --- | --- |
| `npm test` | Engine against slow independent checks, whole pieces against hand-made cases. Takes a minute or two |
| `npm run test:browser` | Built file in Microsoft Edge, desktop and phone size, offline. Needs `playwright-core` |
| `node test/sim.cjs` | The simulation above |

## Limits

- Nobody has knitted a piece with it yet. If you try one, compare the row table with your pattern before you start.
- The wording has not been checked by an experienced knitter.
- Not covered: cables, lace or colourwork across the shaping, short rows, crown decreases, shaping lines that depend on each other, yarn amount.
- Browser tests ran in Microsoft Edge only.

## Made with AI assistance

Code, tests and texts were written with AI assistants (Claude and Codex). One wrote, the other reviewed; the review findings were handled afterwards.

## License

No license has been chosen yet, so the usual copyright applies.
