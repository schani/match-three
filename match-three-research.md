# Why match-three works

A player sees a way to line up three Bs. A more practiced player sees where the C above them will land. Both can enjoy the same move. Only one knows, before touching the board, that it will win.

**The design opportunity is to turn yesterday’s lucky break into tomorrow’s plan.** Leave enough uncertainty for a surprise and enough visible structure for the player to take credit.

This is a design interpretation. The examples below come from rules, designer interviews and player research. The numbers about boards come from a separate, reproducible simulation.

## One board, three choices

One move left. Clear the bottom-right square. Letters stand for colors. Swap neighbors horizontally or vertically to make a straight run of three or more. Clear all runs together, drop pieces straight down, refill from the top, then check again. No special pieces.

```text
      1 2 3 4 5
    ┌───────────┐
  1 │ A C D E D │
  2 │ D B C A D │
  3 │ C A B A E │
  4 │ C B D C E │
  5 │ D B B C C │ ← clear the last C
    └───────────┘
```

There are exactly three legal swaps. Each makes a vertical line of Bs.

| Move | First clear | What happens next |
|---|---|---|
| Move the B in row 2 down | Three in column 2 | The target stays put. |
| Move the B in row 3 left | Four in column 2 | The biggest first clear still misses. |
| Move the B in row 4 right | Three in column 3 | The C in row 2 falls three spaces and completes the bottom row’s last three Cs. |

```text
After the swap      Remove Bs        Let pieces fall
  A C D E D         A C D E D          A C · E D
  D B C A D         D B C A D          D B · A D
  C A B A E         C A · A E          C A · A E
  C D B C E         C D · C E          C D D C E
  D B B C C         D B · C C          D B C C C
```

The dots on the right will refill. **Nothing they contain can spoil the second match.** Change the goal to collecting four Bs immediately and the middle move wins instead. One board teaches both gravity and how a goal changes the value of a move.

## How much of a cascade can you predict?

I generated 40,000 opening boards and evaluated all 718,922 legal swaps. A cascade means at least one further clear after the first. A guaranteed cascade exists when tiles already on the board make that second match after falling, before any new tiles arrive.

| Colors | Mean legal swaps | Boards offering a guaranteed cascade | Random swap guarantees one | Random swap gets one, including refills |
|---:|---:|---:|---:|---:|
| 4 | 27.5 | 99.99% | 39.15% | 62.61% |
| 5 | 19.3 | 98.40% | 28.25% | 47.43% |
| 6 | 14.2 | 89.81% | 20.68% | 36.19% |
| 7 | 10.9 | 74.56% | 15.68% | 28.04% |

Three consequences for design follow.

- **A board can reward both luck and skill.** At six colors, someone who always spots an available guaranteed cascade could secure one on about nine boards in ten. Someone choosing randomly would still see one on over a third. A beginner can enjoy chance cascades while learning to spot sure ones. Actual human performance remains unmeasured.
- **“Play low” is a useful first theory.** At six colors, choosing the lowest first clear produced a cascade 46% of the time. Choosing the highest produced one 20% of the time. Clearing low moves more tiles above the gap. Sometimes that also wrecks a setup. Give players a reason to protect it.
- **Location changes difficulty.** On six-color boards, 63% offered a first clear through row 4, column 4. Just 17% offered one through the bottom-right cell. A center cell belongs to six possible straight triples, a corner to two. Give isolated targets an indirect route such as a line clear, a falling setup or a portable power-up.

**Method.** Run the [simulation](./board-study.mjs) with `node board-study.mjs`. For each color count, 10,000 seeded 8×8 boards were filled left to right, top to bottom, redrawing any tile that completed a triple. This samples stable boards unevenly. No dead boards occurred. Each legal swap got one uniform random refill. Rates average over boards, then equally over eligible moves within each board. Lowest and highest refer to the mean row of the first clear, with ties averaged. The two target tests count first clears only.

These estimates describe a simple generator, with no obstacles, diagonals, specials or refill weighting. They say nothing about a commercial game’s odds, long-run board states, win rates or enjoyment. More colors reduced options and cascades together. The experiment cannot tell which color count players prefer.

## What the player learns

[Raph Koster’s essay](https://www.raphkoster.com/2025/11/03/game-design-is-simple-actually/) treats the ability to predict more accurately as a source of fun. He distinguishes the repeated act of testing an idea from the progression of situations that forces better ideas. That distinction explains how a game can keep the same swipe for years.

| Stage | What the player notices | A situation that teaches the next lesson |
|---|---|---|
| Recognition | Two identical pieces and a gap suggest a move. | Offer several triples and one four. |
| Geometry | A shape makes a tool with a particular reach. | Put the target outside ordinary reach. |
| Gravity | A gap moves everything above it. | Put a useful piece exactly three spaces too high. |
| Preservation | A large clear can pull two specials apart. | Offer a small precise clear that brings them together. |
| Timing | A moving belt or generator has a predictable cycle. | Put the right piece one turn away from alignment. |
| Judgment | A reliable small gain competes with a risky large one. | Replay the position with one move left, then with five. |

**A particularly good reversal comes from Candy Crush Saga.** Its Magic Mixer manufactures obstacles. Ordinarily, destroying it early saves work. When the order requires its output, early destruction can make the level impossible. A familiar threat becomes a resource. The player now asks how long to let it run. The design risk is that players discover the dependency only after they lose. Show the source and remaining quota together. [Mixer rules](https://candycrush.zendesk.com/hc/en-us/articles/360002011778-What-does-the-Magic-Mixer-do) · [Failure condition](https://candycrush.zendesk.com/hc/en-us/articles/33895212569757-What-does-Not-enough-order-targets-mean)

I’d qualify Koster’s claim about uncertainty. A hidden coin toss can make an outcome less predictable while adding nothing to learn. A visible conveyor is deterministic yet supports planning, timing and recovery. Ask **which part of the uncertainty can a player learn to reduce?**

## Mechanics that change the decision

[Jesper Juul’s history of tile matching](https://www.jesperjuul.net/text/swapadjacent/) separates what you can move, which shapes count, whether each action must match, and whether time passes while you think. Those choices explain much of the variety. The last three rows are close relatives that relax the usual swap or minimum-three rules.

| Game | Rule | What becomes interesting |
|---|---|---|
| [Bejeweled 2](https://www.jesperjuul.net/text/swapadjacent/) | Adjacent swaps must form a line. Longer runs create special gems. | Find a useful move among near-matches. Every legal swap clears something. |
| [Bejeweled Twist](https://store.steampowered.com/app/3560/Bejeweled_Twist/) | Rotate a group of four gems. Setup turns are possible. | Mentally rotate several pieces and decide how many turns a plan deserves. |
| [Tetris Attack](https://www.thegameisafootarcade.com/wp-content/uploads/2017/04/Tetris-Attack-Game-Manual.pdf) | Swap horizontally, including into gaps, while the stack rises. Chains can hurt a rival. | Build a chain while preserving room to survive. |
| [Puzzle & Dragons Z](https://csassets.nintendo.com/noaext/image/private/t_KA_PDF/manual-3DS-puzzle-and-dragons-z-and-super-mario-bros-edition-en?_a=DATAg1AAZAA0#page=49) | Move an orb under a time limit. Matched colors activate corresponding attackers. | Plan a route, then execute it under pressure. Team composition changes the value of colors. |
| [Triple Town](https://support.spryfox.com/hc/en-us/articles/219104828-How-to-play-Triple-Town) | Place a piece. Three adjacent grasses become a bush, which can complete a group of bushes and make a tree. | Save space now while deciding where the next generation of pieces should meet. |
| [Gems of War](https://support.505games.com/hc/en/gems-of-war/articles/mana-gem-mastery-and-mana-surge-186) | Matches supply spell energy. Four or five usually grant [another turn](https://support.505games.com/hc/en/gems-of-war/articles/not-receiving-extra-turns-47). | Choose between the color you need and a move that keeps control. |
| [Toon Blast](https://peakgames.helpshift.com/hc/en/4-toon-blast/faq/5-how-to-play/) | Tap groups of two or more. Larger groups produce tools. | Spot a group that can be joined to another by removing the separator. |
| [Two Dots](https://dots.helpshift.com/hc/en/3-two-dots/faq/368-how-do-i-play-two-dots/) | Trace an orthogonal path of two or more. A square clears its color across the board. | Preserve three corners. A short closed shape can beat a long line. |
| [Grindstone](https://www.gamedeveloper.com/design/designing-i-grindstone-i-s-super-satisfying-board-clearing-gameplay) | Start at your character. Chains of ten or more earn stones that bridge colors. Reach an exit after meeting the quota. | The endpoint matters. Leave safely or stay for a better haul. |

Adding freedom has a cost. PopCap tried rotating both ways in *Twist*. Designer Jason Kapalka reported that evaluating both directions slowed play too much for the audience they wanted. An extra legal action can make a game less fluid. [Kapalka interview](https://www.gamedeveloper.com/design/casual-game-design-popcap-s-jason-kapalka-and-i-bejeweled-twist-i-)

### Four ways to change the value of the same swap

**1. Change the goal.** A collection order asks *which color?* Jelly asks *which cell?* Dropping a dragon asks *what supports it?* Raising a bear in soda asks *what’s above it?* Spreading jam asks *where does this clear start, and how far will it reach?* These rules redirect attention across the same board. [Candy Crush Saga modes](https://candycrush.zendesk.com/hc/en-us/articles/360000754897-Which-game-modes-will-I-find) · [Soda Saga modes](https://candycrushsoda.zendesk.com/hc/en-us/articles/115000941085-What-are-the-different-game-modes)

**2. Change reach.** In [Royal Match](https://dreamgames.helpshift.com/hc/en/3-royal-match/faq/6-creating-and-using-the-power-ups/), four in a line makes a rocket, four in a square makes a propeller, an L or T makes TNT and five in a line makes a light ball. These answer different problems of alignment, remote access, density and color. A [propeller carrying TNT](https://dreamgames.helpshift.com/hc/en/3-royal-match/faq/7-power-up-combinations/) combines delivery and area, with uncertain placement. [Candy Crush’s striped and wrapped combination](https://candycrush.zendesk.com/hc/en-us/articles/211939685-Creating-and-combining-Special-Candies) widens a cross. Creating a special leaves a visible unfinished plan. Cashing it in costs the chance to combine it later.

**3. Change the board.** A layered covering asks for repeated visits. A spreading obstacle competes for space. A [conveyor advances every move and a teleporter connects distant cells](https://community.king.com/en/candy-crush-saga/discussion/322163/the-conveyor-belt-and-teleporters). Now a harmless move elsewhere can be a way to wait. A good test for a new blocker is whether it changes *which* move you want, or merely increases the number of times you have to make it.

**4. Change the pressure.** [Bejeweled 3](https://images.popcap.com/www/images/product/extras/strategyguides/bejeweled3/1033/bejeweled3strategyguide.pdf#page=2) uses the same swap across [different modes](https://store.steampowered.com/app/78000/Bejeweled_3/). Zen invites a steady rhythm. Lightning rewards fast sequences and collecting extra time. In Butterflies, dangers gather at the top. In Diamond Mine, the work is at the rock face below. A clock rewards speed, a move budget rewards efficiency, and moving threats reward triage.

### What carries beyond the board

A [Homescapes win](https://playrix.helpshift.com/hc/en/14-homescapes/faq/1087-how-do-i-play-match-3-levels/) earns stars for mansion repairs. A [Bejeweled Blitz score](https://www.ea.com/games/bejeweled/bejeweled-blitz) earns a place in a competition. [Candy Crush lives](https://candycrush.zendesk.com/hc/en-us/articles/360000750878-How-do-lives-work) govern when a player can retry. Each changes the meaning or cost of a session. Compare that with *Gems of War*, where the team chosen before a battle changes the value of a match during it. Ask whether the larger game should provide a reason to return, a new decision inside the puzzle, or both.

## What makes the moment satisfying?

A good move offers several pleasures in sequence. These are design hypotheses, with different levels of evidence below.

1. **Recognition.** A busy field resolves into a familiar shape. The player found something. Distinct silhouettes help. Kapalka says PopCap tried fruit and struggled to distinguish seven mostly round objects, then settled on faceted gems. [Bejeweled postmortem](https://www.gamespot.com/articles/polishing-bejeweled/1100-6301815/)
2. **Anticipation.** A visible pair of specials one row apart invites the player to imagine the payoff. A pause before committing can be part of the pleasure. A hint that fires too early can take that discovery away.
3. **Confirmation.** The piece goes where intended. The predicted line lights up. The obstacle cracks. The player can trace cause to effect and feel competent.
4. **Surplus.** One small gesture does more work than expected. A second fall is suspenseful because the player has time to see a possible match forming. If the cascade destroys a saved combination, the same spectacle can feel like a loss of control.
5. **Closure.** The last stubborn square clears. The board visibly opens up. This can be more satisfying than clearing twenty irrelevant pieces because it resolves an intention held across several turns.
6. **Rhythm.** Once the patterns become familiar, scanning and swiping can become restful. PopCap’s untimed tutorial proved popular enough to become classic play. Mastery can be pleasurable to exercise even when there’s little left to learn. [Kapalka’s account](https://www.gamespot.com/articles/polishing-bejeweled/1100-6301815/)

### Feedback should explain the move

Koster’s four feedback questions make a practical review checklist. [PopCap’s designers](https://www.theguardian.com/technology/gamesblog/2012/aug/08/popcap-secrets-of-game-design) also describe sound and animation as a way of teaching what matters.

| Player’s question | Design response |
|---|---|
| What can I do? | Make free, locked and movable pieces visually distinct. Encode color with shape. Show direction on a line-clearing piece. |
| Did the game understand me? | Let the selected tile follow the gesture. Return an invalid swap promptly and visibly. |
| What did I cause? | Show the match at its origin, then the blast path, then the fall. Give successive waves distinct sound cues. Keep the next playable area readable. |
| Did it help? | Crack the affected layer and update the relevant counter. Reserve the strongest cue for a consequential result, even a single final tile. |

**A failed prototype is instructive.** In *Grindstone*, early versions showered players with coins on ordinary moves. Testers kept making short chains. The team wanted longer ones, so it concentrated the reward at ten, where the earned stone also makes future long chains easier. The feedback taught a tactic and the reward became a tool for practicing it. [CAPY interview](https://www.gamedeveloper.com/design/designing-i-grindstone-i-s-super-satisfying-board-clearing-gameplay)

## What the evidence supports

| Evidence | Finding | Limit |
|---|---|---|
| [Visual search in a match-three task](https://games.jmir.org/2019/2/e13620/), 52 participants across three age groups | Search time varied with set size, the variety of distractors and age. | This measured search. More time spent looking can reflect legibility problems as easily as deeper thinking. |
| [Larche & Dixon, Candy Crush](https://pmc.ncbi.nlm.nih.gov/articles/PMC8943660/), 60 players | Easy levels produced the least reported flow. Regular and very hard levels produced comparable flow, although hard levels were more frustrating. Perceived skill mattered. | Flow measures absorption. It cannot tell you how pleasant the experience was. |
| [Larche, Musielak & Dixon, Candy Crush](https://pmc.ncbi.nlm.nih.gov/articles/PMC5445157/), 57 students analyzed | Near misses were most frustrating. Urge to continue was higher than after clear losses at the statistical threshold (p = .05). The difference from wins was inconclusive (p = .27). | The study measured immediate urge. It did not establish long-term enjoyment or actual retention. |
| [Juul & Begy, tile matching](https://www.jasonbegy.com/uploads/5/0/7/7/50772065/juiciness.pdf), 46 students | Extra sound and particles coincided with higher quality ratings and lower scores. Neither difference was statistically significant. | Preliminary study. It leaves both effects uncertain. |
| [Kao et al., CHI 2024](https://nickballou.com/publication/2024-kao-et-al-juicy/), 1,699 participants | Tying feedback to success increased reported curiosity, competence and sense of impact. The amplification treatment reduced all three. | An action RPG. The authors flag possible interference with agency. Test the principle in a matching game. |
| [Brändle, Wu & Schulz, 2025](https://www.nature.com/articles/s41598-025-14628-2), three game datasets and two experiments | Intermediate challenge, expected difficulty and success all helped explain enjoyment. | Cross-genre evidence. No universal target win rate follows. |
| [Candy Crush survey](https://www.sciencedirect.com/science/article/pii/S073658531500132X), 409 respondents in China | Players’ reported motives grouped around mobility, entertainment, social connection, achievement and relaxation. | One surveyed population. The same person may want different things on different days. |

The studies qualify a simple mastery account. A player can be absorbed and frustrated, enjoy an easy familiar routine, or want another attempt after an unpleasant one. **Measure enjoyment, agency and retries separately.**

## What I’d prototype and test

Start with the worked board’s idea. Let the player see a consequence, predict it, then use it for a purpose. Introduce each change in a position where its effect is obvious. Give a few variations, a test, then a breather. [King’s Jeremy Kang](https://www.pocketgamer.biz/king-on-finding-the-fun-in-candy-crush/) describes designing for rhythm as well as difficulty and revisiting levels after player feedback.

| Test | Hold constant | Look for |
|---|---|---|
| Planned versus lucky cascade | Same clear count and reward. In one version the decisive piece is visible, in the other it arrives on refill. | Ask for a prediction before the move and a separate satisfaction rating after. Can players reproduce the tactic on a new board? |
| Corner versus center | Same board seeds, move budget and target count. Move the target, then introduce a line clear. | How many turns offer a credible route to progress? Do players learn the indirect route or wait for a refill? |
| Feedback intensity versus relevance | Replay equivalent positions with quiet cues, effects on every match, or strong cues reserved for goal progress. | Ask players what changed. Measure errors, time to find the next move and preference independently. |
| Relaxation versus mastery | Same boards, with free play, a move budget or a clock. | Ask which mode players would choose for a break and which they would practice. Split results by experience. |

For automated checks, compare random moves, largest immediate clears and goal-directed play on the same seeds. Record success, stranded targets, turns with only one option and dependence on favorable refills. A gap between strategies identifies places to look for learnable decisions. Watch people play to see whether they can find them.

### Two cautions from development research

- [King’s playtesting study](https://gwern.net/doc/reinforcement-learning/imitation-learning/2018-gudmundsson.pdf) found that imitating human moves predicted level success more accurately on average than its tree-search baseline on 200 held-out *Candy Crush Saga* levels. A strong solver and a typical player can struggle in different places.
- [Eckmann, Schiesser & von Mammen](https://downloads.hci.informatik.uni-wuerzburg.de/2024-CoG-RoyalCrush.pdf) found uneven difficulty changes as obstacle counts increased. Adjacent obstacles can share a hit. One tester played all configurations, so treat the patterns as hypotheses.

**The most useful playtest question after a loss is “What would you try differently?”** For a game about mastery, a specific new plan is promising. For a game about relaxation, ask whether the player enjoyed the last minute even if the score went nowhere.
