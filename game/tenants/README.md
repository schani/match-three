# The Tenants

![The Landlord reaches, gets hurt, sleeps, eats the house](landlord.jpg)

Match-three in an apartment house, the first level of the app. Pictures and sounds load as they are needed. The pictures are AVIF, so iPhones need iOS 16.

- **Rent**: burst enough tenants of the three families on the bill before the Landlord's watch has gone round. It runs only while nothing bursts.
- **His hand** comes for a tenant now and then. A burst right beside it saves the tenant and three seconds; otherwise he eats, and that family owes two more.
- **Busts**: for everyone he eats, he spits a marble bust of himself into the same column. It falls, but cannot be moved or matched, and matches beside it leave it whole. Only guests break it; Gramps turns it back into the tenant. Nine at most.

  ![He spits out a bust; four in the house; a guest breaks them; the pause screen](busts.jpg)

- **Rent paid**: the bill is stamped, the seconds left turn into money, and every bust breaks. Then two guests stand in the doors of the hallway. Tap one: he jumps into the house and may drop in again from then on; the other gets another chance later. The next rent is higher, and the watch starts shorter and runs faster, with no end to it.

  ![Stamped; two guests at the door; one is picked; he moves in](payday.jpg)

- **Rent unpaid**, he eats the whole house and the game is over.
- **Matches** are three or more in a line, across or down. Lines that cross burst together. A burst waits for whoever is still on the way to its line, and whoever lands in it goes along.
- **The street** below has thirteen strangers, dealt like cards. Each wants something in time, or helps himself and leaves his rubbish. Only the match you make yourself counts, not what falls into place after it; hold a tenant and the street shows what his match would do. The wrong match costs 2.5 of their seconds; time holds while the right one is on its way, and shrinks with each lease.

  | Who | Wants | Takes | Gives |
  | --- | --- | --- | --- |
  | Raccoon | One color | 6 seconds | 4 seconds |
  | Rats in a coat | Two colors | 8 seconds | 6 seconds |
  | Goose | Any match, within 5 seconds | 5 seconds | 3 seconds |
  | Bull | Three matches, never the color shown | 8 seconds | A floor bursts |
  | Penguin | One color | | 5 seconds |
  | Dog | No match for 5 seconds | 6 seconds | The Landlord naps |
  | Pigeons | A color each | 1 rent each | 3 off the rent |
  | Gorilla | Four at once | 8 seconds | 8 seconds |
  | Weasel | A color that keeps changing | 3 rent | 3 off the rent |
  | Mime | The same color twice running | 8 seconds | 6 seconds |
  | Toad | One of two colors | | 6 seconds, or 3 off the rent |
  | Vulture | Three colors in order | 4 rent | 6 off the rent |
  | Rhino | Blows; his weak color changes with each | 4 rent | Two floors burst |

  ![All thirteen strangers](street.jpg)

- **Rubbish**: whoever beats you in the street also throws a bag into the house. It buries a tenant and cannot be moved. A match right beside it frees him, as does any guest who clears a bust. After six moves it spills onto a neighbor. Five at most.

  ![In the air; three stages; it spills; freed](rubbish.jpg)

- **Guests** have powers. Tap one, or drag it onto a neighbor to pass on that color; two guests swapped go off at double strength. The first rent has only Little Bruno; every rent paid adds the one you pick, simple ones offered first. Four at once bring one of those, five two, seven three; so does a chain reaction of five bursts after the player's own. One also comes when busts leave no move. The fine print has all thirteen.

  ![All thirteen guests, and three at work](guests.jpg)

- **Money** comes from bursts and seconds left. The pawnshop opens after every lease paid and sells eleven heirlooms, each with a use of its own, for the rest of the game. Each one bought makes the next cost half as much again; inherited ones do not count. The shop is painted on a roller blind: LET ME OUT, or a pull at the cord, whips it up. At game over the next tenants inherit one, plus one for every five leases. A price tag hangs from the bill once you can pay: tap it and he forgets three tenants, for twice as much each time. Best counts what you earned, not what is left.
- **Surprises**, dealt like cards every few moves:

  | What | How it goes |
  | --- | --- |
  | Parcel | A match beside it opens it: a guest, gold, a bang or rubbish |
  | Telephone | Rings for eight seconds. Six callers, two of them bad |
  | Sweethearts | They move without a match. Side by side they kiss, and both families burst |
  | The cat | Nobody moves whoever she sits on. A match beside her sends her to another seat, three in all. She scratches the Landlord |
  | Gold | One new tenant in fifty wears a medal and pays extra within eight moves |

- **Odd leases**, from the second on: a conveyor belt, a family reunion, low gravity.
- **His mother** takes every fifth lease: more rent, quicker hands, and she keeps changing the bill. One thing in the pawnshop is free afterwards.
- **☰** pauses. From there: the fine print, other levels, start over and sound.
- **The Fine Print** explains everything in the game. It is the house cut open, a room for each entry. Scroll it by hand or by lift; tap a room to walk in and see what it does, tap again to see it once more, swipe to the next. Heirlooms you own wear a tag. Nothing in there changes the game underway.

  ![The way in; the roof; two rooms; the street](fineprint.jpg)

- **Levels** lead to The Spillway and First Crystal. The game saves itself and waits, paused, when you come back.
- Nothing shakes when the system asks for reduced motion.

| File | Job |
| --- | --- |
| `grid.mjs` | Rules of the grid: lines, moves, who bursts together, who falls where. No time, no chance, no pictures |
| `board.mjs` | Those rules for soft bodies, each on its own clock |
| `game.mjs` | Rules: rent, watch, hand, queues, guests |
| `surprises.mjs` | Rules of money, heirlooms, surprises and odd leases |
| `finds.mjs` | How surprises look and sound |
| `shop.mjs` | The pawnshop |
| `lore.mjs` | The words of the fine print |
| `acts.mjs` | What goes on in its rooms |
| `book.mjs` | Its house, lift and camera |
| `errands.mjs` | Rules of the street |
| `landlord.mjs` | The Landlord, his bill, watch and hand |
| `street.mjs` | The street and its strangers |
| `menu.mjs` | The pause screen and the other levels |
| `bust.mjs` | How a bust looks and cracks |
| `families.mjs` | The six families: inks, light, silhouette. Everything else counts from this list |
| `guests.mjs` | Who the guests are: name, color, shape, moods |
| `powers.mjs` | What each guest does, as a generator that yields once per physics step |
| `hall.mjs` | The hallway where you pick one of two guests |
| `bag.mjs` | How rubbish and its flies look |
| `show.mjs` | How guests at work look and sound |
| `arm.mjs` | The Landlord's arm: sleeve, elbow, hand |
| `costumes.mjs` | What guests look like: picture, face, moves |
| `wardrobe.mjs` | Heads, hats, gear, skins and hobbies of ordinary tenants, all from one seed |
| `pen.mjs` | Canvas2D-like calls, recorded and sent to WebGL2 in a few batches a frame |
| `blobs.mjs` | The tenants' bodies |
| `files.mjs` | Fetches pictures and sounds on first use |
| `light.mjs` | One small map of colored light, printed as dots over rooms and tenants; night grows as time runs out |
| `rooms.mjs` | Wallpaper, furniture, and cracks that stay until the rent is paid |
| `boom.mjs` | Bursts, and small tenants on their way to the bill or the street |
| `limbs.mjs` | Rubber-hose arms |
| `weather.mjs` | Wind, rain and leaks |
| `sound.mjs` | Packs, voices, band, echo, ambience |

It aims for 120 frames a second on one opaque canvas. iPhones use the clock in [timing.mjs](../timing.mjs), since Safari holds pages at 60. A late processor gets fewer physics steps; late graphics, fewer pixels.

Art comes from GPT Image 2.6 on fal (`make-art.mjs`, `cut-art.mjs`), sounds from ElevenLabs (`make-sounds.mjs`, `cut-sounds.mjs`).

`tests/grid.test.mjs` checks the grid against simple models, `tests/house.test.mjs` plays random games, both with [Hegel](https://hegel.dev). `DEEP=20 node --test tests/house.test.mjs` plays twenty times as many.
