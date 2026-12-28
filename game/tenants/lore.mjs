// The fine print: everything there is in the house, as the Landlord would put it. Words only.
// room: whose wallpaper. wide: takes more of the floor. Entries are drawn by the act of the same id in acts.mjs.
import { guests } from './guests.mjs'
const guest = (id, room, text, small) => ({ id, name: guests.find((g) => g.id === id).name, room, text, small, kind: 'guest' })
const foe = (id, name, room, text, small) => ({ id, name, room, text, small, kind: 'foe' })
const ware = (id, name, text, small) => ({ id: 'ware-' + id, name, room: 'velvet', text, small, kind: 'ware', ware: id })

export const lore = [
  { title: 'The Management', list: [
    { id: 'landlord', name: 'The Landlord', room: 'office', wide: 2, text: 'Owns the house. Eats whoever cannot pay.', small: 'Complaints are welcome, preferably with mustard.' },
    { id: 'rent', name: 'The rent', room: 'office', text: 'Three families owe it. Burst as many of each as the bill says. Every lease costs more.', small: 'Air and daylight are billed separately.' },
    { id: 'watch', name: 'The watch', room: 'works', text: 'It runs while nothing bursts. Once it has gone round, he eats the whole house. Seconds left over become money.', small: 'It is not fast. You are slow.' },
    { id: 'hand', name: 'The hand', room: 'kitchen', text: 'It comes for a snack. A burst right beside it saves the tenant and three seconds. Otherwise he eats, and that family owes two more.', small: 'Plasters are charged to the tenant.' },
    { id: 'bust', name: 'The bust', room: 'suite', text: 'He spits one out for everyone he eats. It cannot be moved, and no match breaks it. Guests do.', small: 'Any likeness is flattering and intended.' },
    { id: 'mother', name: 'His mother', room: 'parlour', wide: 1, text: 'Takes every fifth lease. She wants more rent, grabs faster and keeps changing the bill. Afterwards one thing in the pawnshop is free.', small: 'She still cuts his meat.' },
  ] },
  { title: 'House Rules', list: [
    { id: 'three', name: 'Three in a line', room: 'school', text: 'Drag a tenant onto a neighbor. Three or more of a family in a line burst, across or down, never slantwise.', small: 'It tickles. We asked one, once.' },
    { id: 'four', name: 'Four at once', room: 'school', text: 'They bring a guest. Five bring two, seven bring three.', small: 'Overcrowding is a compliment.' },
    { id: 'chain', name: 'One after another', room: 'school', text: 'A burst that sets off the next pays more each time, up to five times as much. Five of them after your own bring a guest.', small: 'The ceiling will inform the neighbors.' },
    { id: 'paid', name: 'Paid up', room: 'suite', text: 'Two guests stand at the door. Take one: he may drop in for the rest of the game. The other tries again later.', small: 'The one you sent away remembers.' },
    { id: 'pair', name: 'Two guests', room: 'dressing', text: 'Tap a guest to set it off. Drag it onto a neighbor to give it that color. Swap two guests and both go off twice as strong.', small: 'Not covered by the insurance. Nothing is.' },
  ] },
  { title: 'The Tenants', list: [
    { id: 'family0', name: 'Otto', room: 'parlour', text: 'In love with everybody, breakfast included. Plays the bass.', small: 'Seen in a different hat every day. Tap him.' },
    { id: 'family1', name: 'The Dots', room: 'kitchen', text: 'Always worried, usually with good reason. Plays the drums.', small: 'One lease. Nobody has dared to count heads.' },
    { id: 'family2', name: 'Boris', room: 'cellar', text: 'Has not enjoyed anything since the war with the upstairs neighbor. Plays the trombone at it.', small: 'Do not wake. Do not leave asleep either.' },
    { id: 'family3', name: 'Gus', room: 'dressing', text: 'Licks things to find out what they are. Plays the accordion.', small: 'The wallpaper is strawberry.' },
    { id: 'family4', name: 'Blanche', room: 'suite', text: 'Too good for this house, and four months behind. Plays the vibraphone.', small: 'White does not mean clean.' },
    { id: 'family5', name: 'Fifi', room: 'attic', text: 'Faints twice a day, always toward an audience. Sings.', small: 'The heart is real. The tears are rented.' },
  ] },
  { title: 'Guests', list: [
    guest('bruno', 'works', 'Jumps, breaks through every floor below him and takes the ground floor along.', 'The basement was not always a basement.'),
    guest('baloney', 'parlour', 'Lets go of his air and flies through the house. Whoever he hits bursts.', 'He says it is a trumpet.'),
    guest('donna', 'suite', 'Sings until her whole floor and staircase crack.', 'No refunds on glasses, dentures or neighbors.'),
    guest('babushka', 'kitchen', 'Bursts everyone around her, then hops on, one doll smaller. Four times.', 'The smallest one does the accounts.'),
    guest('achoo', 'cellar', 'Sneezes. Everyone around him catches one color, then they all burst.', 'The tissue is a family heirloom.'),
    guest('octavia', 'dressing', 'Tickles eight at once until they burst, those who owe rent first.', 'Legally, one handshake is eight.'),
    guest('watt', 'works', 'Passes the current from neighbor to neighbor, ten in a row.', 'Her electricity bill is a love letter.'),
    guest('gulp', 'kitchen', 'Swallows everyone around her. Then burps.', 'She calls it visiting relatives.'),
    guest('leon', 'attic', 'Takes on a color, reels in seven of the same and bursts with them.', 'He was in the previous room too.'),
    guest('pym', 'attic', 'Says boo. Everyone jumps to a better room, and the busts crumble.', 'Late with the rent since 1887.'),
    guest('disco', 'dressing', 'Picks one color. It dances until it drops, all over the house.', 'Has never seen a morning.'),
    guest('lou', 'cellar', 'Pulls the plug. The two lowest floors go down the drain.', 'Please do not ask what he found.'),
    guest('gramps', 'office', 'Turns the watch back ten seconds, and every bust into the tenant it was.', 'He is only right twice a day.'),
  ] },
  { title: 'Unusual Leases', list: [
    { id: 'belt', name: 'The conveyor belt', room: 'works', text: 'One floor moves over by a room after every move of yours.', small: 'Standing still is extra.' },
    { id: 'reunion', name: 'The reunion', room: 'parlour', text: 'One family has everybody over. They keep coming for the whole lease.', small: 'Uncle Otto has not been invited since the piano.' },
    { id: 'moon', name: 'The light lease', room: 'attic', text: 'The Landlord saves on gravity. Everyone falls slowly.', small: 'It was the third highest item on the bill.' },
  ] },
  { title: 'Trouble', list: [
    { id: 'parcel', name: 'The parcel', room: 'mail', text: 'A match beside it opens it. Inside: a guest, gold, a bang or rubbish.', small: 'It ticks. That may be the good one.' },
    { id: 'phone', name: 'The telephone', room: 'mail', text: 'Rings for eight seconds. Tap it: pizza, an aunt with money, time, a raffle, the Landlord or a prank.', small: 'Not answering is also an answer.' },
    { id: 'love', name: 'The sweethearts', room: 'suite', text: 'They change places without a match. Bring them side by side: they kiss, and both families burst.', small: 'Burst one, and the other will not get over it.' },
    { id: 'cat', name: 'The cat', room: 'parlour', text: 'Nobody moves whoever she sits on. A match beside her sends her to another seat, three in all. She scratches the Landlord, too.', small: 'Pets are forbidden. She has been told.' },
    { id: 'gold', name: 'The medal', room: 'office', text: 'One new tenant in fifty wears one. Burst him within eight moves and he pays extra.', small: 'For bravery, or for paying on time. Same thing.' },
    { id: 'rubbish', name: 'The rubbish', room: 'cellar', text: 'Buries a tenant. A match right beside it frees him. After six moves it spills onto a neighbor.', small: 'Collection day was abolished.' },
  ] },
  { title: 'The Pawnshop', list: [
    { id: 'magpie', name: 'The pawnbroker', room: 'velvet', wide: 1, text: 'Opens after every lease you pay. What you buy stays until the game is over, and each thing makes the next one dearer.', small: 'Everything was found. Some of it was even lost.' },
    { id: 'money', name: 'The money', room: 'velvet', text: 'Every burst pays, one after another pays more, and so do seconds left over. Spend it here, or on him.', small: 'It does not buy happiness. It buys a loo.' },
    { id: 'heirs', name: 'The inheritance', room: 'attic', text: 'When you go, one heirloom stays for the next tenants, and one more for every five leases.', small: 'The debts stay too, but he lost the list.' },
    { id: 'bribe', name: 'The bribe', room: 'office', text: 'A price tag on the bill means you can afford it. Tap it and he forgets three tenants. The next one costs twice as much.', small: 'It is a gift. He is just very forgetful around gifts.' },
    ware('loo', 'The loo', 'Four at once flush a bust or a rubbish bag.', 'Hold the handle. No, longer.'),
    ware('stove', 'The stove', 'Burns his fingers every other time he reaches in.', 'Today’s special: knuckles.'),
    ware('tank', 'The fish tank', 'Keeps the cat busy. She sits on nobody.', 'The fish has stopped sleeping.'),
    ware('fridge', 'The fridge', 'He raids it first, once a lease, and leaves the tenant alone.', 'The light stays on. He checked.'),
    ware('fire', 'The fireplace', 'Burns rubbish bags after two moves.', 'Smells of Sunday.'),
    ware('bed', 'The bed', 'He begins every lease with a nap, and the watch waits.', 'Previous owner never got up either.'),
    ware('tv', 'The television', 'Strangers in the street stop to watch, and give you more time.', 'It only shows the street.'),
    ware('cuckoo', 'The cuckoo clock', 'When time runs out it finds eight more seconds, once a lease.', 'Nobody asks where from.'),
    ware('mirror', 'The mirror', 'Four at once bring one guest more.', 'He also looks better in it.'),
    ware('piano', 'The piano', 'Three bursts in a row bring a guest instead of five.', 'Three keys work. They are the right ones.'),
    ware('washer', 'The washer', 'Every burst pays half as much again.', 'What was on the money is not our business.'),
  ] },
  { title: 'The Street', list: [
    { id: 'street', name: 'The way home', room: 'street', wide: 1, text: 'Somebody always wants something, and only the match you make yourself counts. The wrong one makes them impatient. Whoever beats you leaves his rubbish.', small: 'The house is not responsible for the outside.' },
    foe('raccoon', 'The raccoon', 'street', 'Wants one color. Takes 6 seconds, or leaves 4.', 'The mask is his own face.'),
    foe('rats', 'Two rats in a coat', 'street', 'Want two colors. Take 8 seconds, or leave 6.', 'The lower one has never seen anything.'),
    foe('goose', 'The goose', 'park', 'Any match will do, but within 5 seconds. Takes 5, or leaves 3.', 'Do not look at it. It has looked at you.'),
    foe('bull', 'The bull', 'alley', 'Three matches, never the color he shows. Takes 8 seconds, or breaks a floor for you.', 'It is not about red. It is about you.'),
    foe('penguin', 'The ice cream man', 'park', 'Wants one color and takes nothing. Leaves 5 seconds.', 'Flavors: fish, vanilla fish.'),
    foe('dog', 'The dog', 'alley', 'Let him sleep: no match for 5 seconds. Wake him and he takes 6. Otherwise the Landlord naps along.', 'He is dreaming of your leg.'),
    foe('pigeon', 'The pigeons', 'park', 'A color for each of the three. Whoever goes without adds 1 to the rent. All three take 3 off.', 'They know where you eat.'),
    foe('gorilla', 'The gorilla', 'alley', 'Impressed by nothing less than four at once. Takes 8 seconds, or leaves 8.', 'He does not even want it.'),
    foe('weasel', 'The weasel', 'alley', 'His color keeps changing. Adds 3 to the rent, or takes 3 off.', 'The pea has been in his ear all along.'),
    foe('mime', 'The mime', 'street', 'The same color twice running. Takes 8 seconds, or leaves 6.', '…'),
    foe('toad', 'The fortune teller', 'park', 'Takes nothing. One color brings 6 seconds, the other takes 3 off the rent.', 'You will tap this again.'),
    foe('vulture', 'The debt collector', 'street', 'Three colors in his order. Adds 4 to the rent, or takes 6 off.', 'He has time. You have a payment plan.'),
    foe('rhino', 'The champion', 'alley', 'Hit his weak color. It counts double and changes with every blow. Adds 4 to the rent, or breaks two floors for you.', 'Undefeated, if you ask the rhino.'),
  ] },
]
export const entries = lore.flatMap((s) => s.list)
