// What he who writes says of what he does. Dry, short, small letters, and about this song: `x` is what is known of it, times as one reads them.
// Each is said once in a remix.

const many = (n) => ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"][n] ?? String(n);
/** Words for how often. */
const often = (n) => (n === 1 ? "once" : n === 2 ? "twice" : `${many(n)} times`);

export const TITLES = [
  (x) => `${x.hook}, over and over`, (x) => `what happened at ${x.hook}`, (x) => `${many(x.bars)} bars later`, (x) => `not at ${x.was}`, (x) => `the quiet bit at ${x.quiet}`,
  (x) => `${x.key}, with scissors`, () => "do not play this to the singer", (x) => `after ${x.hook} it is all like this`, () => "returned with damage", () => "i only wanted to hear one bit", (x) => `${x.was} was a suggestion`,
  () => "the tape was like this when i found it", (x) => `everything between ${x.quiet} and ${x.hook}`, () => "somebody else's favourite song", () => "a small repair", () => "left in the car", () => "it was fine before", (x) => `${x.length} of evidence`,
  () => "borrowed, not returned", () => "second opinion", () => "the good scissors", () => "minutes of the last meeting", () => "please rewind", (x) => `from ${x.hook} with love`,
];

export const SAYS = {
  // ---- How it begins ----
  asItIs: [(x) => `this is ${x.start}. nobody has touched it yet`, (x) => `it came in at ${x.was}, in ${x.key}. hello`, () => "press play. be polite", () => "first the way they meant it", (x) => `${x.length} long. we do not have all night`, () => "listen to it once, properly", () => "it was a nice song. remember that", () => "hands off for four bars"],
  oneWord: [(x) => `one word, from ${x.hook}`, () => "it only has to be said once. it does not know that", () => "start with the bit everyone sings", () => "just the mouth. nothing round it", (x) => `${x.hook}. there. that. again`, () => "that syllable owes me money"],
  oneBit: [(x) => `one bit, from ${x.hook}`, (x) => `this corner of ${x.hook}, please`, () => "nobody sings here. fine. then this will", (x) => `${x.hook}. there. that. again`, () => "that note owes me money"],
  cold: [() => "no introduction. you know this one", (x) => `straight to ${x.hook}. i am not waiting`, () => "they left the door open", () => "it was already going when i came in", () => "sorry about the volume"],
  nextDoor: [() => "a drummer has moved in next door", () => "the neighbours are practising. on it", () => "somebody downstairs has the same record", () => "through one wall, so far", () => "the wall is holding"],
  backwards: [() => "find the start of the tape. from the wrong end", (x) => `rewind past ${x.start}`, () => "it is nicer than it should be, backwards", () => "someone has put the reel on the wrong way round"],
  spin: [() => "let go of the reel", () => "the motor needs a second", () => "belt's a bit loose. there it goes"],
  radio: [() => "somebody in the next car has it on", () => "am radio, two streets away", () => "from a kitchen, with the door shut", () => "that is how i heard it first"],
  joins: [() => "the bass has been told where to stand", () => "here is the drummer. he is early", () => "let the kick in. it was raining", () => "one more person in the room", (x) => `still ${x.key}. still polite`, () => "slowly, he has not eaten"],
  more: [() => "a bit more light", () => "closer", () => "turn it round so i can see the back", () => "now with the lid off", () => "do not look at it directly"],
  // ---- What leads to a drop ----
  ladder: [() => "hold on to something", (x) => `${x.ours}. we never discussed ${x.ours}`, () => "the stairs are steeper than they look", () => "breathe in", () => "it always does this before it bites", () => "faster. no. faster"],
  ladder2: [() => "one piece. all of it", () => "do not blink", () => "here", () => "that is the sound of the scissors", () => "and"],
  hush: [() => "wait for it", () => "nobody move", () => "...", () => "now say nothing", () => "listen to the room", () => "this is the bit where it stops"],
  brake: [() => "a thumb on the reel", () => "i have stopped it. it did not like that", () => "power cut", () => "the tape gives up first", () => "lean on it until it stops"],
  zoom: [() => "closer. closer. closer", (x) => `zoom in on ${x.hook} until it is a tone`, () => "there is a note inside that word", () => "half of it. half of that. half of that"],
  word: [() => "just the word, then", () => "say it with nothing on", () => "leave it alone in there for a moment", () => "last words?"],
  bit: [() => "just that bit, then", () => "leave it alone in there for a moment", () => "with nothing on"],
  suck: [() => "backwards is the shortest way", () => "the whole room breathes in", () => "it all goes down the plughole"],
  count: [() => "somebody counts. he is not good at it", () => "one. two. you know the rest", () => "knock first", () => "a polite knock, at first"],
  // ---- Drops ----
  whole: [(x) => `${x.hook}. all of it. with company`, (x) => `there it is. it comes ${often(x.times)} in the song. once more will not hurt`, () => "nothing is missing. there is just more", (x) => `from ${x.was} to ${x.ours} in one bar`, () => "they never asked for a drummer. they got one", () => "same tune, worse neighbourhood"],
  scissors: [() => "the good scissors", () => "every word in its own bag", () => "i have cut along the dotted line. there was no dotted line", () => "all the right words, not necessarily in the right order", () => "confetti, but you can sing it"],
  stomp: [() => "who let the dutch in", () => "that is not a kick, that is a door", () => "the floor has an opinion now", () => "wear shoes"],
  trap: [() => "half the drums. twice the weight", () => "slow down so it can see us", () => "the 808 has been waiting in the car", (x) => `at half of ${x.ours} it nearly fits in a pocket`, () => "sit down, the bass is talking"],
  blast: [() => "blast. it is what the guitars were asking for", () => "corpse paint on. it suits it", () => "every sixteenth. he will be fine", () => "cold in here. leave it open", () => "the drummer has stopped counting"],
  answer: [() => "they say a bar. he says a bar", () => "let them argue", () => "you first", () => "a question, and what the drummer thinks of it"],
  other: [(x) => `now the part at ${x.other}. it thought it was safe`, (x) => `${x.other}. nobody ever remixes ${x.other}`, () => "wrong page. right song", () => "same people, different room"],
  verse: [(x) => `${x.verse}. the words nobody knows`, (x) => `back to ${x.verse}, where it was still explaining itself`, () => "the verse gets a turn", () => "what they said before they started shouting"],
  again: [(x) => `${x.hook} again. you were humming it anyway`, () => "last time. i keep saying that", (x) => `one more for ${x.hook}`, () => "everybody who is left", () => "all of it, then we go home", () => "the big one. mind the lamps"],
  // ---- What is done while it goes ----
  rechop: [() => "deal the drums again", () => "he has found a better order", () => "cut across, not along", () => "the snare went on holiday. it is back", () => "that bar was too comfortable", () => "no two bars the same. not on purpose", () => "shuffle", () => "take the third hit and put it everywhere", () => "a little tidier. no. less", () => "i dropped the box"],
  restyle: [() => "that line again, with holes in it", () => "make them stammer. it is only fair", () => "swap the ends", () => "read it back to me. backwards", () => "the last word gets most of the attention", () => "same sentence. different teeth", () => "cut it where it breathes", () => "nobody finishes a sentence in this house"],
  bassRuns: [() => "the bass starts running", () => "bass has remembered an appointment", () => "eight to the bar. it asked for it", () => "somebody told the bass"],
  bassWalks: [() => "bass on tiptoe", () => "the bass moves its furniture", () => "lower. there is always a cellar", () => "let the bass finish"],
  tops: [() => "hats. tiny ones. thousands", () => "rain on the roof of the car", () => "something is loose in the dashboard", () => "sprinkle"],
  stomps: [() => "put a foot through it", () => "a bigger foot", () => "now the floor as well", () => "someone upstairs is dancing. badly"],
  kit: [() => "another drummer. the first one is lying down", () => "same hands, worse drums", () => "move the whole kit into the corridor", () => "found these in a skip"],
  keyUp: [(x) => `up ${x.lift}. the ceiling can take it`, () => "up. breathe helium", () => "everybody up one floor", () => "pitch it till it squeaks, then stop"],
  keyDown: [() => "and back down. gently", () => "down again. ears popping", () => "that is where it lived"],
  colour: [() => "this was in the attic", () => "someone has brought an instrument", () => "a friend of the chords", () => "it needed curtains", () => "keep the chords warm"],
  half: [() => "the drummer finds the brake", () => "half as fast. see what it was", () => "wade through it", () => "like that, but in mud"],
  rust: [() => "leave the drums out in the rain", () => "eight bits is plenty", () => "it is meant to sound like that. it is now"],
  drill: [() => "all rolls. no bread", () => "he cannot stop either", () => "sew it shut", () => "every hole at once"],
  breath: [() => "cut a hole in it and look through", () => "nobody told him to stop. he stopped", () => "leave one bar open", () => "mind the gap", () => "he has dropped a stick"],
  window: [() => "everybody out for two bars", () => "come up for air", () => "somebody has opened a window", () => "hear it think"],
  goesOn: [(x) => `and how it goes on, at ${x.on}`, () => "turn the page", () => "the second half of the sentence", () => "let it finish. it has manners"],
  fewer: [() => "take something away. see who notices", () => "less. then we will talk", () => "he can hear himself again"],
  // ---- Where it is quiet ----
  quiet: [(x) => `the bit at ${x.quiet}. leave it be`, (x) => `${x.quiet}. nobody shouts here`, () => "open a window", () => "it was this all along", (x) => `eight bars off. in ${x.key}, please`, () => "put the scissors down"],
  alone: [() => "only the voice. it does not know we left", () => "everyone out. not you", () => "sing it to the chair", () => "no band. just the breath before each line"],
  aloneBit: [() => "everyone out. leave the tune on", () => "with nobody watching", () => "only what was there before the drums"],
  slow: [() => "at the speed of honey", () => "half speed. it turns out to be a hymn", () => "i wanted to see how it was made", () => "as slow as it felt"],
  worn: [() => "the copy of the copy", () => "found under the seat, played every summer since", () => "this tape has been in a fire", () => "what is left after a thousand plays"],
  beside: [(x) => `the chords by themselves. ${x.chords}`, () => "just the furniture", () => "what they were standing on", () => "hum it on something small"],
  returns: [() => "somebody knocks", () => "he only came for his jacket", () => "careful with the door", () => "is it safe", () => "a heartbeat, or the fridge"],
  // ---- How it ends ----
  strip: [() => "sweep up", () => "put the drums back in their boxes", () => "count the pieces. there are more than before", () => "it nearly fits back together"],
  home: [(x) => `the end of it, as they left it, at ${x.end}`, () => "give it back", () => "wipe the fingerprints off", () => "and nobody was hurt", () => "you can have it back now", () => "it still plays. more or less"],
  midword: [() => "and then", () => "the tape ran", () => "sorry, i have to", () => "that is all there was in the"],
  brakeEnd: [() => "stop", () => "thumb. reel. good night", () => "out of electricity", () => "lights off on the way out"],
};
