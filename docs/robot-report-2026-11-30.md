# Robot playtests, B7 part 2 (2026-11-30)

Human playtests are on hold, so robots played instead: whole online games in real Chromium tabs against the built
web client served by the real server, with the B6 bots choosing every move from what the page offers. How to run
them: `docs/playtest-b7.md` "Robot playtests". Script: `scripts/robot-playtest.mjs`.

## What ran

- **Short profile** (the CI job), 3 games at once, timers at 0.25 of the rulebook's (22.5 s turn): 2, 3 and 4
  players; a server restart; no signal for 20 s; a dropped socket; a closed tab rejoining from the offer; a locked
  phone for 90 s; the rejoin link on another device; an idle player removed after 3 timed-out turns; a host kick; a
  rematch. Run several times while building; green on the final code (about 10 minutes).
- **Soak**, `PROFILE=soak GAMES=32 CONCURRENCY=5 SCALE=0.33` (29.7 s turn, 19.8 s grace, 39.6 s budget), seed
  `soak`: 32 games (11 with 2 players, 11 with 3, 10 with 4), 62 phone tabs (half with a 4× slower CPU), 4 server
  restarts, 3 hosts leaving, 2 idle players, 2 host kicks, 3 rematches, 16 losses of signal (20 or 90 s), 8 locked
  phones, 8 closed tabs, 4 rejoin links, 4 dropped sockets. 45 minutes: 26 passed; the 6 that failed were the robot's own checks (the Repellent card is shorter by design, a tab removed in the game's last update was not watched to the end, the rematch was looked for on the old host's tab, a card in flight during a server restart was counted), fixed in the script, and all 6 passed when played again. A first soak (25 of the same games, before the
  fixes) found the host problem below in all 3 games where the host left; a container restart cut it short.

## What it found

| Pri | Finding                                                                                                                                                                                                                          | Fix                                                                                                                                   |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| P2  | A host who closes their tab mid-game keeps the role (away misses never remove anyone), so at the end nobody can press Play again or remove anyone. 3 of 3 soak games where the host left.                                        | Designer's choice: an away host hands the role to the next connected player; it does not come back (`hostLeft.test.ts`, protocol §7). |
| P2  | Quick players put a phone more than 15 s behind, and the skip dropped every waiting card: 49 and 42 of 53 cards shown in one game. The skip test counted the dice and sailing at full length, though the catch-up shortens them. | The skip test uses the caught-up length; a skip keeps the newest cards that fit in 15 s (`animation.test.ts`, architecture §13).      |
| P3  | After any reconnect (a drop, a server restart) the animation queue resets to the view: a card in flight is not shown, and the "Last card" line starts empty. By design (the view is the truth); 1 card of 69 in one soak game.   | Not changed (note for the final UX/UI build).                                                                                         |

No game got stuck, no seat was lost, no award or result differed from the engine's replay of the saved game, and no
missed turn or removal broke the rulebook. The robot script's own mistakes found on the way (a proxy that could
reorder bytes, the rejoin link needs a click, the Repellent card is shorter by design, the host can change) were
fixed in the script.

## Timings (soak)

- Game length: median 6.8 minutes, at most 11 (robots at human pace wait for each animation; median 130 actions,
  at most 176).
- Longest wait for any update in a game: median 8.6 s, at most 29.9 s (an idle player's turn timer, 29.7 s). The
  limit checked was the turn timer plus the 10 s floor plus slack (49.7 s).
- Back in the game after a fault (connected and caught up): no signal median 0.6 s, at most 2.4 s; closed tab and
  rejoin from the offer median 0.4 s, at most 1.3 s; dropped socket median 0.8 s; locked phone at most 1 s; rejoin link
  on another device at most 0.9 s.
- Drawn cards on phones: 3,208 flips seen of 3,303 cards drawn across all 62 phone tabs. Every phone that never lost
  its connection saw every card, each at full length and inside the screen; the rest were cards missed while that
  phone was offline, locked or closed.

## Left for people

Robots cannot say whether 90 s feels enough on a phone, whether the awards reveal feels like a payoff, whether a card
is easy to read, or whether the game is fun. The human playtests (`docs/playtest-b7.md`) are still needed.
