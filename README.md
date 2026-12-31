# SportSort

A daily sports puzzle: put six players in order for one odd stat, highest first, in three attempts.
Angular 21 and TypeScript, no backend.

## Commands

| Command                | What it does                                                |
| ---------------------- | ----------------------------------------------------------- |
| `npm start`            | Run locally at http://localhost:4200                        |
| `npm test`             | Unit tests: scoring, dates, streaks, sharing                |
| `npm run validate`     | Check `public/puzzles.json`                                 |
| `npm run test:scripts` | Tests for the validator and the puzzle generator            |
| `npm run build`        | Validate, then build to `dist/`. Bad puzzles stop the build |

## Adding a puzzle

Add an entry to `public/puzzles.json`, then run `npm run validate`. No code changes are needed.
VS Code autocompletes the fields from `puzzles.schema.json`.

- `date` is the day the puzzle is live, in each player's own time zone.
- `id` must be unique. Don't change it once the puzzle is live, because saved games refer to it.
- Players can be listed in any order. The game shuffles them the same way for everyone.
- Leave out `sample`. It marks made-up data and shows a note in the game.

To try a puzzle before its day, run `npm start` and open `http://localhost:4200/?date=2026-12-31`.
The bar at the bottom of the game does this for you: **Replay** restarts the current puzzle, **Next
puzzle** opens the next date, including drafts you haven't approved, and **Clear stats** resets
the streak. Previews keep separate progress and stats, and only work in development.

## Behaviour worth knowing

- If midnight passes during a game, the player can finish it. It counts for the day it belongs to.
- A streak counts days in a row solved. A loss or a missed day ends it, and so does a day with no
  puzzle, so the validator warns about gaps between dates.
- All puzzles, including future ones, are in a public file. Anyone who looks for the answers can find them.

## Drafting puzzles

Puzzles can be drafted from open data. NFL and NBA take turns, day by day. Nothing is published until
you approve it.

1. `npm run draft` drafts the next 30 days. Use `npm run draft -- --days 7` for a different number.
2. Read `drafts/review.md`. It has the answers, and says which numbers to check by hand.
3. `npm run reject -- 2027-01-05` replaces a puzzle you don't like. You can list several dates.
4. `npm run approve` moves the drafts into `public/puzzles.json`. Use
   `npm run approve -- --through 2027-01-15` to approve only part of them.

| League | Data                                                                             | Careers from |
| ------ | -------------------------------------------------------------------------------- | ------------ |
| NFL    | [nflverse](https://github.com/nflverse/nflverse-data)                            | 1999         |
| NBA    | [SportsDataverse](https://github.com/sportsdataverse/sportsdataverse-data)       | 1996–97      |

Both cover the regular season only, and only retired players are used, so totals can't change later.
Where a second set of career totals exists, only players whose totals match in both are used. The few
NFL stats that come from one source can be one or two away from what other sites say.

Both datasets are licensed CC BY 4.0, so keep the credit that `sourceName` shows in the game.

- To add a category, add a row to `scripts/drafts/nfl.mjs` or `scripts/drafts/nba.mjs`.
- To add a league, write a file like those and list it in `scripts/drafts/leagues.mjs`.
- The rules for fair puzzles, such as gaps between values and how often things can repeat, are in
  `RULES` in `scripts/drafts/generate.mjs`.
