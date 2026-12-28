// Foley and voices for The Tenants. ELEVENLABS_API_KEY=… node make-sounds.mjs <raw dir> [name prefixes…]
import { existsSync, writeFileSync } from 'node:fs'
const solo = ' Single isolated sound effect, close, dry, immediate start, no music, no background noise.'
// Per pack: pop ×3, big burst, melt, squeeze ×2, land ×2, nope, poke, eyeball bounce.
const shape = [['pop1', 0.6], ['pop2', 0.6], ['pop3', 0.6], ['big', 1.8], ['melt', 0.9], ['squeeze1', 0.5], ['squeeze2', 0.5], ['land1', 0.5], ['land2', 0.5], ['nope', 0.6], ['poke', 0.5], ['eye', 0.5]]
const packs = {
  jelly: [
    'A fat wobbly jelly bursts with one deep juicy wet PLOP', 'A big gelatin dessert dropped on a plate, one thick wet SPLAT with a wobble', 'One plump wet bubble of slime popping, round and juicy',
    'Massive gooey slime explosion, huge wet SPLOOSH, then small wet blobs splattering down',
    'Two blobs of slime slowly merging, thick gooey slurp rising in pitch', 'Short wet squelch of a hand squeezing jelly', 'Quick slippery slime squish between fingers',
    'A lump of jelly drops on a table with a wet thud', 'A gummy blob lands softly, one tiny damp pat',
    'Two short low wet squelches, like jelly saying no', 'One finger poking firm jelly, tiny wet boing', 'One small slimy grape bounces on a tile, tiny wet tick',
  ],
  mouth: [
    'One loud round mouth pop, lips smacking open, comic', 'A person pops a finger out of their cheek, one hollow loud pop', 'A person makes one juicy kissing smack POP with the lips',
    'A man blows one long loud wet raspberry with his lips, comic mouth explosion sound',
    'A person slurps slowly through pursed lips, pitch rising', 'A person makes a very short squeaky sucking sound through the teeth', 'A person makes a quick wet cheek squelch',
    'One soft tongue cluck, low and hollow', 'One soft low tongue cluck, hollow, comic',
    'A person makes a short disapproving double tut with the tongue, tsk tsk', 'A person makes one tiny high tongue click', 'A person makes one small high lip pop, pip',
  ],
  balloon: [
    'One party balloon pops, sharp bright bang with rubber snap', 'A water balloon bursts on the floor, loud snap and splash', 'A rubber balloon popped with a needle, loud',
    'A giant balloon pops with a very loud bang, then air hisses out and rubber scraps flutter',
    'A balloon being blown up with one breath, rushing air and squeaky stretching rubber', 'Short squeaky rub of fingers on a balloon', 'Tiny high balloon rubber squeak',
    'An inflated balloon bounces softly off the floor, one light hollow bup', 'A rubber ball lands, one soft hollow thump',
    'Air squeals out of a pinched balloon in two short descending farts', 'A finger flicks an inflated balloon, one hollow ping', 'A tiny bouncy rubber ball bounces once, high boink',
  ],
  toybox: [
    'One rubber duck squeezed hard, bright squeak then pop', 'A pop gun toy shoots its cork, one hollow POP', 'A squeaky dog toy stomped flat, one abrupt comic squeak',
    'A big metal spring goes BOING, then many wooden toy blocks and squeaky toys tumble onto a floor',
    'A wind-up toy being wound up quickly, clicking faster and rising', 'Short squeak of a rubber squeaky toy', 'Tiny soft plush toy squeaker chirp',
    'One hollow wooden toy block drops on a table', 'One small plastic brick clicks into place',
    'A toy horn honks twice, low and rude', 'One tiny toy bell ding', 'One glass marble bounces once on wood, small click',
  ],
  cartoon: [
    '1940s cartoon sound effect: cork pop with a short rising slide whistle', '1940s cartoon sound effect: springy BOINK pop', '1940s cartoon sound effect: wet tomato splat with a xylophone plink',
    '1940s cartoon sound effect: slide whistle rises then a giant cannon KABOOM with falling junk',
    '1940s cartoon sound effect: rising slide whistle glissando, tension building', '1940s cartoon sound effect: short rubber band stretch twang', '1940s cartoon sound effect: quick zip whoosh',
    '1940s cartoon sound effect: one jaw harp boing, short and low', '1940s cartoon sound effect: one coconut bonk',
    '1940s cartoon sound effect: muted trombone, two short falling wah wah notes', '1940s cartoon sound effect: one short xylophone blink', '1940s cartoon sound effect: one tiny high boing bounce',
  ],
  kitchen: [
    'One champagne cork pops out of a bottle, round and loud', 'A vacuum sealed jam jar lid opens with one bright metal pop', 'A ripe tomato is smashed flat on a wooden board, one juicy crunch splat',
    'A pot lid bangs off with a pop, soup splatters, and the metal lid spins and clatters on the kitchen floor',
    'Thick sauce comes to a boil, gloopy bubbles rising faster', 'Ketchup squirts out of a nearly empty squeeze bottle, short and rude', 'A wet sponge being squeezed once in a sink',
    'A ball of dough slapped once on a floured table', 'An egg cracks once on a bowl rim',
    'A wooden spoon knocks twice on a pot, dull', 'One teaspoon taps a glass, short clear ting', 'One pea drops in a metal bowl, tiny ping',
  ],
  orchestra: [
    'Orchestra pit: one staccato pizzicato string chord with a cork pop', 'Orchestra pit: one short comic tuba oom with a woodblock', 'Orchestra pit: one bright staccato brass stab',
    'Orchestra pit: giant finale hit with cymbal crash, timpani and bass drum',
    'Orchestra pit: quick rising string tremolo crescendo', 'Orchestra pit: one short clarinet glissando upward', 'Orchestra pit: one short violin slide squeak',
    'Orchestra pit: one soft timpani note, short', 'Orchestra pit: one low pizzicato double bass note, short',
    'Orchestra pit: bassoon plays two short grumpy low notes', 'Orchestra pit: one triangle ting, short', 'Orchestra pit: one high woodblock tick',
  ],
  swamp: [
    'One big thick mud bubble bursts in a swamp, deep BLOP', 'One fat bullfrog croak cut short by a wet plop', 'A boot pulled out of deep mud, one loud sucking POP',
    'Huge thick mud bubble explodes, deep BLOOOP, then heavy wet mud clods splat into swamp water',
    'Swamp gas gurgles up faster and faster under thick mud', 'One short squelch of a rubber boot in mud', 'One quick wet slap of a fish',
    'One clod of mud drops on wet ground, soft splat', 'One small stone plops into a pond',
    'Two short low toad grunts, unimpressed', 'One tiny tree frog peep', 'One single water drop falls into a cave pool, plink',
  ],
  crisp: [
    'One bubble wrap bubble popped, extremely close ASMR, crisp snap', 'One soap bubble bursting magnified, tiny wet crisp tick', 'One fresh seed pod snapped open, extremely close ASMR, crisp',
    'Many bubble wrap bubbles popped rapidly in one squeeze, dense crisp crackle',
    'Extremely close ASMR, honey poured slowly, sticky soft stretching', 'Extremely close ASMR, short sticky tape peel', 'Extremely close ASMR, one soft kinetic sand squish',
    'Extremely close ASMR, one marshmallow dropped on paper', 'Extremely close ASMR, one felt ball lands on wood',
    'Extremely close ASMR, two dull fingertip knocks on cardboard', 'Extremely close ASMR, one fingernail tap on glass', 'Extremely close ASMR, one tiny bead bounces on porcelain',
  ],
}
// Per character: contentment while merging, strain while swelling, fright, answer to a poke, displeasure.
const cast = {
  gremlins: [
    'tiny excited baby gremlin with a high squeaky voice', 'three tiny nervous mice-like creatures squeaking together', 'small grumpy gravel-voiced goblin', 'silly dopey cartoon creature with a wobbly tongue', 'sleepy little posh ghost with a soft airy voice', 'lovesick tiny pixie girl with a breathy squeaky swooning voice',
  ],
  grownups: [
    'jolly fat man with a booming nasal voice', 'nervous gossiping old lady', 'grumpy old man with a very low voice', 'goofy tall young man with a cracking voice', 'haughty elegant opera lady', 'melodramatic silent film diva with a breathy trembling swooning voice',
  ],
  choir: [
    'operatic comic tenor', 'three part barbershop tenors in close harmony', 'very low russian basso profondo', 'yodeling falsetto singer', 'coloratura soprano', 'sultry smoky female jazz torch singer with slow vibrato',
  ],
}
const acts = [
  ['joy', 0.9, 'one short blissful contented wordless "mmmm" with a smile'],
  ['strain', 0.8, 'one wordless strained "nnnnGGHH" with puffed cheeks, holding breath, rising in pitch, about to burst'],
  ['fear', 0.6, 'one very short startled wordless gasp "hah!"'],
  ['poke', 0.5, 'one very short ticklish wordless giggle "hee"'],
  ['nope', 0.6, 'one short annoyed wordless grumble "hmpf"'],
]
const notes = [
  ['band-bass', 1, 'One single plucked note on an upright double bass, low G, warm, round, let it ring. No other notes.'],
  ['band-kick', 0.5, 'One single soft jazz bass drum kick, short and round.'],
  ['band-hat', 0.5, 'Closed hi-hat cymbal, one short bright tick, acoustic drum kit.'],
  ['band-bone', 0.8, 'One single short staccato trombone note with plunger mute, middle G. No other notes.'],
  ['band-accordion', 1.2, 'One single sustained accordion note, G above middle C, steady. No other notes.'],
  ['band-vibes', 1.5, 'One single vibraphone note, high G, soft mallet, let it ring. No other notes.'],
  ['band-voice', 1, 'A sultry female jazz singer sings one single short note "doo", steady pitch, C above middle C, dry. No other notes.'],
  ['foe-raccoon', 1, 'A sneaky cartoon crook chuckles through his teeth, "heh heh heh", close.'],
  ['foe-rats', 1, 'Two cartoon rats squeak and giggle excitedly over each other.'],
  ['foe-pigeon', 1.1, 'A fat pigeon coos menacingly and flutters its wings.'],
  ['foe-vulture', 1.2, 'A very posh old man clears his throat twice, dry and disapproving, then rustles paper.'],
  ['foe-bull', 1.2, 'A huge angry bull snorts loudly and scrapes the ground with a hoof.'],
  ['foe-gorilla', 1, 'A gigantic gorilla gives one very deep unimpressed grunt, "hmph".'],
  ['foe-weasel', 1.2, 'Three cups shuffled quickly on a wooden table, then a sly nasal snicker.'],
  ['foe-dog', 1.6, 'A fat bulldog snores, one long wet comic snore with fluttering lips.'],
  ['foe-dogbite', 1, 'A big angry bulldog wakes up and barks twice, very loud, then snaps its jaws.'],
  ['foe-goose', 0.9, 'One angry goose honks three times very fast, aggressive, close.'],
  ['foe-rhino', 1.3, 'A boxing ring bell rings once, then two enormous heavy footsteps stomp.'],
  ['foe-mime', 0.9, 'Two gloved palms squeak on a pane of glass, short comic squeaky rub.'],
  ['foe-penguin', 1.3, 'An ice cream cart bicycle bell and a tiny music box jingle of four cheerful notes.'],
  ['foe-toad', 1.2, 'One low mystical gong hit softly, then a deep old toad croak.'],
  ['foe-punch1', 0.5, 'One comic cartoon boxing glove punch, meaty rubbery whack.'],
  ['foe-punch2', 0.5, 'One heavy slap on a rubber belly, short comic thwack.'],
  ['foe-dodge', 0.5, 'One quick whoosh of somebody ducking, light and short.'],
  ['foe-out', 1.5, 'Cartoon knock-out: a hollow coconut bonk, then a descending slide whistle and a distant metal dustbin crash.'],
  ['foe-mugged', 1.4, 'A coat is ripped open, coins spill on a pavement, quick running footsteps, a mean cartoon laugh.'],
  ['foe-loot', 1, 'A handful of coins and a small bell, bright happy cash register ka-ching.'],
  ['thing-gulp', 0.6, 'One big wet throat swallow, gulp, deep and cartoonish.'],
  ['thing-burp', 1.6, 'A gigantic monster lets out one enormous deep cartoon burp.'],
  ['landlord-spit', 0.5, 'A huge cartoon mouth spits something out, one short wet PTOO.'],
  ['bust-spit', 0.9, 'A huge cartoon mouth strains and spits out something very heavy, deep wet "PTOOO" with a hollow stone knock.'],
  ['bust-land', 1, 'A heavy marble statue drops onto a wooden floor, one deep short thud, a few cups rattle.'],
  ['bust-tap', 0.5, 'Knuckles knock once on a solid block of marble, short, dull, dense.'],
  ['bust-crumble', 1.1, 'A marble statue cracks and collapses into a small heap of stones, short crunchy crumble.'],
  ['landlord-mad', 1.1, 'A huge angry deep-voiced monster man grumbles wordlessly, "grrrmph".'],
  ['landlord-reach', 1.4, 'Thick rubber stretching slowly and creaking, tense, low.'],
  ['landlord-chuckle', 1.4, 'A huge deep-voiced greedy monster man chuckles quietly to himself, wordless, sly "heh heh heh".'],
  ['landlord-ahem', 0.9, 'A huge deep-voiced impatient man clears his throat once, "ahem".'],
  ['landlord-ouch', 0.9, 'A huge deep-voiced monster man yelps in pain, short surprised "OW!".'],
  ['landlord-chew', 1.3, 'A giant mouth chews something rubbery twice and swallows with a gulp.'],
  ['landlord-feast', 2.6, 'A giant mouth sucks in air like a huge vacuum, wind rushing in, rising.'],
  ['landlord-sulk', 1.2, 'A huge deep-voiced man, defeated and annoyed, lets out one long grumbling sigh.'],
  ['landlord-snore', 2.2, 'A giant snores once, slow deep breath in, soft whistling breath out.'],
  ['landlord-honk', 0.5, 'A big soft clown nose is squeezed once, one low honk.'],
  ['tick', 0.5, 'One single loud tick of a big old pocket watch, close.'],
  ['coin', 0.6, 'One gold coin drops on a pile of coins, short bright clink.'],
  ['cheer', 1.6, 'A small crowd of tiny squeaky cartoon creatures cheers, yay, short.'],
  ['yuck', 0.7, 'A monster spits out something disgusting, short wet "bleh".'],
  ['snap', 0.5, 'One strand of sticky goo stretches and snaps, tiny wet elastic snap.'],
  ['thunder', 2.5, 'One distant soft thunder rumble.'],
  ['drip', 0.5, 'One water drop leaks from a ceiling onto something soft, plip.'],
  ['air-dusk', 10, 'Calm city rooftop at sunset, faint far traffic, a few pigeons cooing, soft wind. Steady seamless ambience, no music, no voices.', true],
  ['air-rain', 10, 'Steady gentle rain on a tin roof and gutters. Seamless ambience, no thunder, no music.', true],
  ['win', 2.2, 'A tiny ragtag basement brass band plays one short triumphant fanfare, ta-daa, comic.'],
  ['hall-bell', 1.2, 'An old apartment doorbell rings once, warm mechanical ding-dong.'],
  ['bag-throw', 0.8, 'A heavy plastic rubbish bag is hurled through the air, rustling whoosh.'],
  ['bag-land', 0.9, 'A full wet rubbish bag slams onto a floor, one squelchy heavy splat with rattling tin cans.'],
  ['bag-spill', 1.1, 'Thick slime oozes and glugs out of a torn plastic bag, disgusting, short.'],
  ['bag-gone', 0.9, 'A stuffed plastic bag is popped, short burst, plastic flutters, one tin can rolls away.'],
  ['shop-bell', 1, 'A small brass shop door bell jingles once as the door opens.'],
  ['shop-buy', 1, 'An antique cash register rings, drawer slides open, ka-ching, coins.'],
  ['shop-no', 0.8, 'A magpie clicks its beak and gives one short dismissive chatter.'],
  ['shop-pull', 0.9, 'An old window roller blind is pulled down by its cord, wooden ratchet clicks and a tense spring creaks.'],
  ['shop-whip', 1.6, 'An old window roller blind is let go and snaps all the way up, very fast whirring whoosh, then flap flap flap flap as it spins around its roller.'],
  ['book-lift', 0.9, 'A tiny old hotel elevator arrives, one clear small bell ding and a soft metal clunk.'],
  ['book-note', 0.5, 'One sheet of thick paper is slapped flat on a wooden table.'],
  ['phone-ring', 1.4, 'A 1930s black table telephone rings once, loud mechanical double bell.'],
  ['phone-pick', 0.5, 'A heavy old telephone receiver is lifted off its cradle, one click.'],
  ['phone-talk', 1.4, 'A tiny excited cartoon voice babbles nonsense through an old telephone receiver, tinny, wordless.'],
  ['cat-sit', 1, 'A fat spoiled cat gives one smug lazy meow.'],
  ['cat-hiss', 0.8, 'A fat cat hisses angrily, short, close.'],
  ['cat-leap', 0.9, 'A startled cat screeches and leaps away, short comic yowl.'],
  ['parcel-open', 0.8, 'Wrapping paper is torn open quickly and a small spring pops out, boing.'],
  ['love-kiss', 1.1, 'One long loud comic smooching kiss ending in a pop, then a tiny harp glissando.'],
  ['love-start', 1, 'Two tiny harp notes and a dreamy little cartoon sigh.'],
  ['belt', 1, 'An old wooden conveyor belt clunks forward one step, ratchet and squeaky rollers.'],
  ['lose', 2, 'A door slams shut, then a sad tuba plays two falling notes, comic.'],
]
// Guests: what each one does, in the order it is heard.
const guests = [
  ['poof', 0.7, 'A magic trick puff of smoke with a tiny sparkling chime, someone appears.'],
  ['donna-inhale', 0.9, 'An opera singer takes one huge deep theatrical breath in.'],
  ['donna-sing', 2, 'A coloratura soprano opera singer holds one single extremely high loud note with heavy vibrato, crescendo, comic.'],
  ['donna-glass', 0.9, 'A wine glass shatters, bright, short.'],
  ['achoo-ah1', 0.6, 'A silly cartoon man with a cold, short nasal gasp before a sneeze: "ah".'],
  ['achoo-ah2', 0.8, 'A silly cartoon man with a stuffy nose about to sneeze, longer rising gasp: "aaahhh".'],
  ['achoo-choo', 1.3, 'A gigantic explosive wet cartoon sneeze, "TCHOOO!", then droplets.'],
  ['gulp-suck', 1.5, 'A huge vacuum suction, wind rushing into a giant cartoon mouth, rising, slurping.'],
  ['baloney-puff', 0.7, 'A rubber balloon is blown up with one quick strong breath, stretching squeak.'],
  ['baloney-fly', 2.4, 'An inflated balloon let go flies around the room, long comic flatulent raspberry whizz changing pitch, then sputters out.'],
  ['watt-hum', 0.6, 'Electric transformer hum swells up quickly, buzzing.'],
  ['watt-bolt', 0.5, 'One sharp crackling tesla coil electric arc, zap.'],
  ['disco-start', 1.2, 'A 1970s disco whistle blows twice, tweet tweet, over one funky string stab.'],
  ['octavia-reach', 0.7, 'Several rubber hoses stretch out fast, comic rubbery whoops.'],
  ['octavia-tickle', 1.5, 'A group of tiny cartoon creatures being tickled, giggling uncontrollably, breathless.'],
  ['pym-rise', 0.9, 'A comic old ghost moans "oooOOO" rising in pitch.'],
  ['pym-boo', 0.8, 'A posh old ghost shouts one sudden loud "BOO!".'],
  ['bruno-jump', 0.7, 'A heavy sumo wrestler grunts "hup!" and leaps, big whoosh.'],
  ['bruno-floor', 0.5, 'Something very heavy breaks through one wooden floor, short crunch.'],
  ['bruno-land', 1.3, 'A gigantic weight slams into the ground, deep boom, plates and furniture rattle.'],
  ['lou-plunge', 0.5, 'A rubber toilet plunger slammed down on a wet drain, one deep wet hollow thud with suction.'],
  ['lou-strain', 1, 'Thick rubber stretched to the limit, creaking, with a rising straining squeak.'],
  ['lou-pop', 1, 'A gigantic wet cork is pulled out of a flooded pipe, one enormous hollow POP followed by a gush of water.'],
  ['lou-whirl', 3, 'A giant whirlpool roars and swirls faster and faster, water being sucked down a huge drain, rising in pitch.'],
  ['lou-plug', 1, 'The last water gurgles down a bathtub drain, a loud long comic slurp ending in one tight rubber thunk.'],
  ['babushka-open', 0.5, 'A wooden nesting doll is twisted and pops open, short hollow wooden pop.'],
  ['babushka-hop', 0.5, 'A tiny cartoon old lady voice cries "hop!" with a small boing.'],
  ['leon-lick', 0.5, 'A frog tongue whips out and sticks, thwip and a wet slap.'],
  ['gramps-wind', 1.3, 'A big old grandfather clock is wound up backwards, ratchet clicking fast.'],
  ['gramps-cuckoo', 1, 'A cuckoo clock calls once, cuckoo, wooden and cheerful.'],
]
const list = [
  ...guests.map(([n, s, text]) => ['guest-' + n, s, text + solo]),
  ...Object.entries(packs).flatMap(([p, lines]) => lines.map((text, i) => [p + '-' + shape[i][0], shape[i][1], text + '.' + solo])),
  ...Object.entries(cast).flatMap(([c, who]) => who.flatMap((w, k) => acts.map(([a, s, how]) => [`${c}-${k}-${a}`, s, `Vocal sound of a ${w}: ${how}. No words.${solo}`]))),
  ...notes,
]
const [raw, ...only] = process.argv.slice(2)
const queue = list.filter(([n]) => (only.length ? only.some((o) => n.startsWith(o)) : !existsSync(`${raw}/${n}.mp3`)))
console.log(queue.length, 'of', list.length)
async function worker() {
  for (let job; (job = queue.shift()); ) {
    const [name, duration_seconds, text, loop = false] = job
    for (let tries = 0; ; tries++) {
      const r = await fetch('https://api.elevenlabs.io/v1/sound-generation', {
        method: 'POST',
        headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, duration_seconds, loop, prompt_influence: 0.5, model_id: 'eleven_text_to_sound_v2' }),
        signal: AbortSignal.timeout(120000),
      })
      if (r.ok) {
        writeFileSync(`${raw}/${name}.mp3`, Buffer.from(await r.arrayBuffer()))
        break
      }
      const why = r.status + ' ' + (await r.text()).slice(0, 200)
      if (r.status !== 429 || tries > 6) {
        console.error(name, why)
        process.exitCode = 1
        break
      }
      await new Promise((ok) => setTimeout(ok, 1500 * (tries + 1)))
    }
  }
}
await Promise.all(Array.from({ length: 5 }, worker))
