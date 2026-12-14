# The Spillway · Make the dam the opponent

**I’d prototype a three-stage level that floods at the end.** Keep the same board, including every unused charged stone. A player who spots a column blast early can save it for the gate below. That gives them a reason to think ahead, then a reason to play fast.

## One run

1. **Unseal the wall.** Collect 18 red rings. After the last one, the water gets louder and an old seam opens across the middle row. Let the current cascade finish.
2. **Split the seam.** Break stones over any five of the seven marks. A horizontal blast can do it in one hit. Give the first two stages 16 moves combined.
3. **Drain the flood.** The move counter gives way to a rising waterline with 20 seconds to the crest. Three outlets span the bottom two rows. Each needs two hits, one per cascade wave. Opening an outlet visibly lowers the pool and buys four seconds. Open all three to win.

Keep the waterfall’s flow steady. Show the danger in the **rising pool** below the wall. Carved notches on the sides stay readable when muted. As it approaches the top, bring in a strained stone groan and a low drum. Cut the drum when a drain opens. Keep every symbol legible.

Run the clock only while the board is settled and playable. Finish accepted swaps before declaring a loss. A player can still swap settled stones during a cascade, effectively gaining a move against the clock. That rewards an intentional follow-up, while a long automatic cascade costs nothing.

**The interesting move** comes with one seam mark left. Spend the column blast and finish immediately, or spend a move on a smaller match and keep that blast lined up over the last drain. The forecast has to show the drains before the flood begins.

## What the current game allows

The opening board took the engine’s move picker **five swaps**. The three-stage version took it **17**. The phases ended on swaps 5, 7 and 17.

| Rules | Median swaps with target priority | Target priority wins | Random legal swaps win |
|---|---:|---:|---:|
| Current 18 rings in 18 moves | 7 | 99.4% | 91.2% |
| 36 rings in 18 moves | 14 | 79.3% | 36.1% |
| Three stages in 22 moves, no clock | 15 | 86.7% | 18.8% |

Doubling the target extends play but keeps asking for the same color. The staged version takes about as long and rewards choosing *where* to break the wall. Its middle stage is brief, with a median of two swaps when targeting the seam. Let it be a quick payoff.

The timed finish is sensitive to speed. With 16 moves to reach the flood, 921 of 1,000 target-focused runs got there. Assuming two, four or six seconds of thinking per final swap, **864, 752 or 440** of the original 1,000 won. Start with 20 seconds as a playtest setting. Compare against the 22-move version on a phone.

[Reproduce the experiment](./spillway-pacing.mjs) with `node concept/spillway-pacing.mjs`. Each rule set used the same 1,000 board seeds and two strategies. One chose random legal pairs. The other used the engine’s ring heuristic, then favored visible hits on remaining targets. Neither looked at future refills or made live swaps. The median includes runs continued beyond the move budget. Timing is a calculation on those runs. Human win rates, enjoyment and retention remain unmeasured.

## Other directions

| Option | What the player does | Tradeoff and precedent |
|---|---|---|
| **Three gates** | Play the three stages with 22 moves total. Save a charge for the next gate. | Good for deliberate play. No need to hurry. [Bejeweled Stars and Blitz](https://www.ea.com/games/bejeweled/bejeweled-stars/news/bejeweled-stars-for-blitz-fans) separate planning from speed. |
| **Rising columns** | Two channels start backing up. Vertical matches drain one completely. Horizontal matches lower several a little. Lose if one overflows. | Strong spatial pressure. Always offer a fallback when the right vertical match is unavailable. [Bejeweled 3 · Ice Storm](https://images.popcap.com/www/images/product/extras/strategyguides/bejeweled3/1033/bejeweled3strategyguide.pdf#page=8) uses this orientation tradeoff. |
| **Aftershocks** | A crack appears with three moves until it spreads. Break on or beside it to contain it. A miss buries a few cells in removable rubble. | Time to think, but each swap costs an opportunity. [Candy Crush](https://community.king.com/en/candy-crush-saga/discussion/246645/everything-you-need-to-know-about-the-candy-bomb) has per-move countdowns. Use a recoverable consequence here. |
| **Hold back the flood** | The pool rises throughout the run. A manual follow-up during a cascade stalls the rise for two seconds, once per chain. Survive as long as possible. | Directly rewards live swaps. Needs generous input windows. [Tetris Attack](https://www.mariowiki.com/Tetris_Attack) pauses the rising stack on combos and chains. |
| **Dig deeper** | Start with a minute. Expose the foot of the wall to earn 15 seconds and reveal a deeper section. Chase a depth record. | Endless excavation with clear milestones. Avoid a single stranded corner deciding the run. [Bejeweled 3 · Diamond Mine](https://images.popcap.com/www/images/product/extras/strategyguides/bejeweled3/1033/bejeweled3strategyguide.pdf#page=13) awards time at dig lines. |
| **Leave or stay** | Opening the last drain secures the level. Leave now or keep playing a flooded wall for a rare stone. A loss forfeits only the bonus. | A reason to continue after winning. [Grindstone’s designer](https://www.gamedeveloper.com/design/designing-i-grindstone-i-s-super-satisfying-board-clearing-gameplay) describes how a player-controlled exit changed the risk calculation. |
| **Silt** | A vent deposits debris every third move. Its deposits expose valuable ore when broken. Seal it early for safety or let it run for a higher score. | Turns a nuisance into a resource. Preview the next deposit. [Candy Crush’s Magic Mixer](https://candycrush.zendesk.com/hc/en-us/articles/360002011778-What-does-the-Magic-Mixer-do) can supply items needed for an objective. |

## Why come back?

Offer **retry this wall** next to a fresh board. Show the closest miss in concrete terms, such as “One hit left on the west drain.” Give each day one shared layout with a personal best for fewest moves or deepest descent. [Grindstone](https://steamcommunity.com/app/1818690/announcements/) uses recurring challenges and leaderboards. A local record is enough to test the appeal.

[Koster’s design essay](https://www.raphkoster.com/2025/11/03/game-design-is-simple-actually/) distinguishes a repeated action from the changing situations that teach players to use it better. Here, the same swipe changes purpose from collecting to targeting to rescuing a run.

There’s a cost to simply raising difficulty. A [Candy Crush study](https://pmc.ncbi.nlm.nih.gov/articles/PMC8943660/) found the easiest games most boring, with comparable flow on regular and hard games. A [large randomized puzzle-game experiment](https://business.columbia.edu/research-brief/digital-future/easier-games-more-revenue) found that easing play for at-risk players improved retention. Neither tells us the right timer for this game.

Test one change at a time. Compare the timed and turn-based endings on matched boards. Track active seconds, intentional live swaps, voluntary retries, next-level starts and exits after a loss. Ask players what they would do differently. If the answer is “save the column blast,” the game taught something. If it’s “hope for better drops,” revise the drain layout.
