# The Tenants

![The Landlord reaches, gets hurt, sleeps, eats the house](landlord.jpg)

Match-three in an apartment house, the first level of the app. Pictures and sounds load as they are needed. The pictures are AVIF, so iPhones need iOS 16.

- **Rent**: burst enough tenants of the three families on the bill before the Landlord's watch has gone round. It runs only while nothing bursts.
- **His hand** comes for a tenant now and then. A burst right beside it saves the tenant and three seconds; otherwise he eats, and that family owes two more.
- **Busts**: for everyone he eats, he spits a marble bust of himself into the same column. It falls, but cannot be moved or matched, and matches beside it leave it whole. Only guests break it; Gramps turns it back into the tenant. Nine at most.

  ![He spits out a bust; four in the house; a guest breaks them; the pause screen](busts.jpg)

- **Rent paid**: the bill is stamped, the seconds left turn into money, and every bust breaks. Then two guests stand in the doors of the hallway. Tap one: he jumps into the house and may drop in again from then on; the other gets another chance later. The next rent is higher and the watch runs shorter.

  ![Stamped; two guests at the door; one is picked; he moves in](payday.jpg)

- **Rent unpaid**, he eats the whole house and the game is over.
- **Matches** are three or more in a line, across or down. Lines that cross burst together.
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

- **Guests** have powers. Tap one, or drag it onto a neighbor to pass on that color; two guests swapped go off at double strength. The first rent has only Little Bruno; every rent paid adds the one you pick, simple ones offered first. Four at once bring one of those, five two, seven three; so does a chain reaction of five bursts after the player's own. One also comes when busts leave no move. The guest list shows all thirteen, each with an Invite button.

  ![All thirteen guests, and three at work](guests.jpg)

- **☰** pauses. From there: other levels, start over, sound, effects, and the drawer with guests, sounds, faces, weather and physics.
- **Levels** lead to The Spillway and First Crystal. The game saves itself and waits, paused, when you come back.
- **Effects: Gentle** turns off shaking. It follows the system's reduced-motion setting until changed.

| File | Job |
| --- | --- |
| `game.mjs` | Rules: rent, watch, hand, queues, guests |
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

It aims for 120 frames a second on one opaque canvas. iPhones use the clock in [timing.mjs](../timing.mjs), since Safari holds pages at 60. A late processor gets fewer physics steps; late graphics, fewer pixels. Feel shows the current rate.

Art comes from GPT Image 2.6 on fal (`make-art.mjs`, `cut-art.mjs`), sounds from ElevenLabs (`make-sounds.mjs`, `cut-sounds.mjs`).
