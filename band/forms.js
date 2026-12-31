// How a remix goes: which scenes there are, what each player is asked for in them, and in what order they may come. Nothing here
// knows of a note. A scene has halves; in a half each seat has a word for how it plays (arrange.js knows what the word means).
//
//   voice   whole | cut | torn | far | chops       record  whole | lid | phone | worn | torn | glimpse     rest  whole | torn
//   tune    plain | octaves | thirds | picked | short | slow     hush  the same, softly     bed  held | stabs | pulse
//   low, deep  long | dig | run | gallop | off | trap            riff  tremolo | chug | powers
//   counter  guide | answer | canon      arp  up | broken | quick     amen, other  polite | wild | torn | half | blast | march     stomp, tops

/** Quiet ones. `of`: which part of the song. */
export const QUIET = [
  { name: "the tune, all alone", of: "hook", heat: 0.34, halves: [{ hush: "plain" }, { hush: "plain", bed: "held" }] },
  { name: "only the singer", of: "verse", heat: 0.44, halves: [{ voice: "whole", arp: "broken" }, { voice: "whole", bed: "held", counter: "guide" }], sung: true },
  { name: "the record, over a telephone", of: "hook", heat: 0.46, halves: [{ record: "phone" }, { record: "phone", hush: "thirds" }] },
  { name: "the record in the sun", of: "quiet", heat: 0.5, halves: [{ record: "worn", arp: "up" }, { record: "worn", bed: "held", hush: "plain" }] },
  { name: "a slow procession", of: "hook", heat: 0.5, halves: [{ hush: "slow", other: "march" }, { hush: "slow", bed: "held", low: "long", other: "march", voice: "chops" }] },
  { name: "somebody in the next room", of: "verse", heat: 0.42, halves: [{ record: "lid", hush: "short" }, { record: "lid", counter: "answer" }] },
  { name: "half asleep", of: "other", heat: 0.48, halves: [{ voice: "far", bed: "held", deep: "long" }, { voice: "far", bed: "held", deep: "trap", tops: "trap" }], sung: true },
  { name: "chords and a syllable", of: "again", heat: 0.45, halves: [{ bed: "held", voice: "chops" }, { bed: "held", voice: "chops", arp: "up", low: "long" }], sung: true },
];
/** Those in which one hears the song go on. */
export const MIDDLE = [
  { name: "the singer and the breaks", of: "verse", heat: 0.7, halves: [{ voice: "whole", amen: "polite", low: "long" }, { voice: "whole", amen: "polite", low: "dig", arp: "broken", counter: "answer" }], sung: true },
  { name: "the record keeps up", of: "verse", heat: 0.76, halves: [{ record: "light", amen: "polite", low: "long" }, { record: "light", amen: "wild", low: "dig" }] },
  { name: "low and slow", of: "verse", heat: 0.72, halves: [{ voice: "whole", deep: "trap", tops: "trap" }, { voice: "cut", deep: "trap", tops: "trap", arp: "up", hush: "short" }], sung: true },
  { name: "bass with holes in it", of: "other", heat: 0.72, halves: [{ voice: "cut", low: "off", other: "polite" }, { voice: "whole", low: "off", other: "polite", bed: "pulse", stomp: "half" }], sung: true },
  { name: "a second opinion", of: "other", heat: 0.74, halves: [{ hush: "plain", amen: "half", low: "long" }, { hush: "thirds", amen: "polite", low: "dig", counter: "guide" }] },
  { name: "its own band, robbed", of: "other", heat: 0.74, halves: [{ rest: "whole", other: "polite" }, { rest: "whole", other: "wild", low: "long", voice: "whole" }] },
  { name: "the singer over the riff", of: "verse", heat: 0.76, halves: [{ voice: "whole", riff: "chug", other: "polite" }, { voice: "whole", riff: "chug", low: "dig", other: "wild" }], sung: true },
];
/** Drops. */
export const LOUD = [
  { name: "the band has it", of: "hook", heat: 0.96, halves: [{ tune: "plain", bed: "held", low: "dig", amen: "wild", stomp: "broken" }, { tune: "octaves", bed: "stabs", low: "run", amen: "wild", counter: "answer", stomp: "broken" }], needs: "tune" },
  { name: "their chorus, in ribbons", of: "hook", heat: 0.95, halves: [{ voice: "cut", low: "dig", amen: "wild", bed: "held" }, { voice: "torn", low: "run", amen: "torn", tune: "thirds", arp: "quick" }], sung: true },
  { name: "the record is torn", of: "hook", heat: 0.95, halves: [{ record: "torn", amen: "wild", low: "dig" }, { record: "torn", amen: "torn", low: "run", stomp: "broken" }] },
  { name: "black", of: "hook", heat: 1, halves: [{ riff: "tremolo", other: "blast", tune: "picked", low: "long" }, { riff: "tremolo", other: "blast", tune: "picked", voice: "far", low: "gallop", bed: "held" }], needs: "chords" },
  { name: "four on the floor", of: "again", heat: 0.97, halves: [{ bed: "stabs", stomp: "four", low: "off", voice: "chops", tops: "even" }, { bed: "stabs", stomp: "four", low: "off", tune: "plain", other: "wild", tops: "even" }], needs: "chords" },
  { name: "the 808 answers", of: "hook", heat: 0.93, halves: [{ voice: "whole", deep: "trap", tops: "trap", other: "half" }, { voice: "cut", deep: "trap", tops: "trap", amen: "wild", counter: "answer" }], sung: true },
  { name: "one foot shorter", of: "hook", heat: 0.95, halves: [{ tune: "short", low: "run", amen: "wild", bed: "stabs" }, { tune: "octaves", low: "run", amen: "torn", bed: "stabs", counter: "answer", riff: "chug" }], limps: true, needs: "tune" },
  { name: "a round", of: "again", heat: 0.93, halves: [{ tune: "plain", counter: "canon", low: "run", amen: "wild" }, { tune: "plain", counter: "canon", low: "gallop", amen: "torn", arp: "quick", voice: "chops" }], needs: "tune" },
  { name: "everybody hits something", of: "other", heat: 0.97, halves: [{ riff: "chug", amen: "wild", stomp: "broken", low: "gallop", voice: "chops" }, { riff: "chug", amen: "torn", other: "wild", low: "gallop", tune: "short" }], needs: "chords" },
  { name: "the record, whole, and a drummer who is not", of: "again", heat: 0.95, halves: [{ record: "light", amen: "torn", low: "dig" }, { record: "light", amen: "torn", low: "run", counter: "answer", stomp: "broken" }] },
  { name: "all the king's horses", of: "hook", heat: 0.96, halves: [{ tune: "plain", other: "march", bed: "held", low: "dig", voice: "far" }, { tune: "octaves", amen: "wild", stomp: "broken", bed: "pulse", low: "run", voice: "far", counter: "guide" }], needs: "tune" },
];
/** Last ones: higher than all before. */
export const FINALE = [
  { name: "all of them at once", of: "hook", heat: 1, halves: [{ voice: "whole", tune: "thirds", bed: "held", low: "dig", amen: "wild", counter: "guide", stomp: "broken" }, { voice: "whole", tune: "octaves", bed: "stabs", low: "run", amen: "torn", counter: "answer", riff: "tremolo", stomp: "four", arp: "quick" }] },
  { name: "nobody goes home", of: "hook", heat: 1, halves: [{ voice: "whole", riff: "tremolo", other: "blast", low: "long", counter: "guide" }, { voice: "cut", tune: "octaves", riff: "tremolo", amen: "torn", stomp: "broken", low: "run", bed: "held", counter: "answer" }] },
  { name: "with the singer on their shoulders", of: "hook", heat: 1, halves: [{ voice: "whole", bed: "stabs", stomp: "four", low: "off", tune: "plain", tops: "even" }, { voice: "whole", bed: "held", stomp: "broken", amen: "torn", low: "gallop", tune: "octaves", counter: "canon", arp: "quick" }] },
];
/** Ways it ends. */
export const ENDS = ["chord", "alone", "telephone", "cut"];

/** Orders of scenes: Q quiet, M the song goes on, L a drop, F the last one. A small letter is half as long. */
export const ORDERS = [
  { name: "a slow door", scenes: "QMLlqMLF" },
  { name: "it had begun before you came", scenes: "LMqLmLQF" },
  { name: "two steps back", scenes: "qQmLQlLF" },
  { name: "it goes on where it was", scenes: "mLqMLQLF" },
  { name: "lights on, lights off", scenes: "qLqLMqLF" },
  { name: "all downhill", scenes: "QmLMlLqF" },
];
/** What may stand between two scenes, `[name, bars, what must be so]`. */
export const TURNS = ["breath", "hush", "stairs", "stop", "zoom", "lid", "rise", "fill", "backwards", "word", "slam"];
