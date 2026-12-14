# Chess Arcade opponent and calibration

The four selector values are **approximate targets on an engine Elo scale**.
They do not represent Chess.com, Lichess or FIDE ratings, and Night Shift does
not assign a rating to players. We reuse measured profiles, rather than
converting a depth or delay into Elo.

| Target | Measured | Upstream 95% interval | Search nodes | Move selection |
| ------ | -------: | -------------------- | -----------: | -------------- |
| 400 | 403 | 311–475 | 300 | Temperature 30, 70% chance of a slip |
| 1000 | 998 | 906–1062 | 300 | Temperature 30, 12.5% chance of a slip |
| 1500 | 1519 | 1429–1588 | 300 | Temperature 8, no extra slips |
| 1800 | 1782 | 1710–1844 | 1000 | Temperature 3, 1% chance of a slip |

[OpenChess's fit and match counts](https://github.com/caydenchapple/openchess/blob/3e949a44324b2614bcd843b4f5269017c0025b7b/calibration/fit-final.txt)
report 7,757 engine games, 195 pairings and a Bradley–Terry model anchored
to Stockfish at UCI Elo 2000 with 60,000 nodes. The
[match inputs and raw results](https://github.com/caydenchapple/openchess/tree/3e949a44324b2614bcd843b4f5269017c0025b7b/calibration)
are upstream; we have not rerun the full ladder or tested ratings against humans.
Fixed node counts give slower devices the same search budget, with more
variation in how long a turn takes. Lower levels are also more willing to pick
a weaker move. At 1500, 1519 is a measured estimate, not a guarantee of strength.

## Licenses and corresponding source

- The opponent is a separate GPL-3.0-or-later worker service, with a
  position-in/coordinate-move-out interface. [GPL license](COPYING.txt).
  The readable [worker](worker.mjs) and [move selection](presets.mjs) are
  hosted alongside it. Move selection is adapted from
  [Cayden Chapple’s OpenChess](https://github.com/caydenchapple/openchess/blob/3e949a44324b2614bcd843b4f5269017c0025b7b/client/src/levels.js).
  Night Shift keeps the four selected configurations and omits unrelated modes.
- Unmodified **Stockfish.js 19.0.1 Lite, single-threaded** by Nathan Rugg and
  contributors. Its two engine files ship from the same origin as this page.
  [Corresponding source, build scripts, and instructions](https://github.com/nmrugg/stockfish.js/tree/0d5dd7944f88c817c07a26bc4fb1905d5f9c46d6)
  and [original release](https://github.com/nmrugg/stockfish.js/releases/tag/v19.0.1).
  The site build verifies both release files against fixed SHA-256 checksums.
- [Chess.js 1.4.0 license](../../chess-engine.LICENSE) (BSD-2-Clause).
