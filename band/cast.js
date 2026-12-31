// Who can be in the band, and the bands there are. An instrument says where it can play and how it means a line; a seat says what
// is wanted of whoever sits there. The listener may put any of `could(seat)` on a seat.
import * as P from "../players/index.js";

const lead = (make, low, high, level, means, more = {}) => ({ make, low, high, level, means, ...more });
/** By name: how it is made (`strip` is the seat's), its lowest and highest note (midi), how loud it stands (dB) and what it means by a line. */
export const INSTRUMENTS = {
  choir: lead((s) => P.choir({ octave: 4, singers: 2, ...s }), 45, 79, -7, "breathes"),
  soprano: lead((s) => P.singer("soprano", s), 60, 83, -5, "sings"),
  "music box": lead((s) => P.musicbox(s), 67, 98, -5, "speaks", { short: true }),
  glockenspiel: lead((s) => P.glockenspiel(s), 72, 100, -6, "speaks", { short: true }),
  bells: lead((s) => P.bell("glass", s), 60, 93, -3, "speaks", { short: true }),
  "dark bells": lead((s) => P.bell("dark", s), 55, 88, -3, "speaks", { short: true }),
  harpsichord: lead((s) => P.harpsichord({ stop: "both", ...s }), 41, 86, -3, null, { short: true }),
  piano: lead((s) => P.piano(s), 36, 96, -2, "shines", { short: true }),
  "old piano": lead((s) => P.piano({ worn: 0.7, ...s }), 40, 90, -3, "aches", { short: true }),
  "electric piano": lead((s) => P.epiano(s), 40, 88, -4, "speaks", { short: true }),
  organ: lead((s) => P.organ("principal", s), 40, 88, -8, "breathes"),
  "reed organ": lead((s) => P.organ("reed", s), 40, 84, -9, "breathes"),
  accordion: lead((s) => P.accordion(s), 53, 86, -5, "sings"),
  violins: lead((s) => P.strings("violin", s), 56, 91, -5, "sings"),
  violas: lead((s) => P.strings("viola", s), 48, 80, -5, "sings"),
  cellos: lead((s) => P.strings("cello", s), 36, 69, -5, "sings"),
  violin: lead((s) => P.violin(s), 56, 93, -3, "sings"),
  erhu: lead((s) => P.erhu(s), 62, 88, -3, "aches"),
  horns: lead((s) => P.horn({ ensemble: true, ...s }), 41, 74, -4, "sings"),
  trumpet: lead((s) => P.trumpet(s), 55, 82, -5, "shines"),
  trombones: lead((s) => P.trombone({ ensemble: true, ...s }), 41, 70, -5, "rages"),
  flute: lead((s) => P.flute(s), 60, 91, -4, "sings"),
  recorder: lead((s) => P.recorder(s), 65, 94, -6, "speaks"),
  koto: lead((s) => P.koto(s), 50, 86, -3, null, { short: true }),
  harp: lead((s) => P.harp(s), 40, 96, -3, null, { short: true }),
  "steel pan": lead((s) => P.steelpan(s), 55, 86, -4, "speaks", { short: true }),
  xylophone: lead((s) => P.xylophone(s), 65, 98, -5, "speaks", { short: true }),
  "lead guitar": lead((s) => P.guitar("lead", s), 50, 86, -5, "sings"),
  "tremolo guitar": lead((s) => P.guitar("black", s), 40, 79, -6, "storms", { picked: true }),
  "cold guitar": lead((s) => P.guitar("cold", s), 40, 79, -6, "storms", { picked: true }),
  "saw lead": lead((s) => P.lead({ shape: "saw", ...s }), 48, 88, -5, "shines"),
  "square lead": lead((s) => P.lead({ shape: "square", ...s }), 52, 91, -6, "shines"),
  supersaw: lead((s) => P.supersaw(s), 45, 86, -6, "shines"),
  hoover: lead((s) => P.stab("hoover", s), 45, 79, -6, null),
  "rave organ": lead((s) => P.stab("organ", s), 45, 81, -6, null),
  "brass stab": lead((s) => P.stab("brass", s), 43, 79, -6, null),
  theremin: lead((s) => P.theremin(s), 55, 86, -5, "sings"),
  plucks: lead((s) => P.pluck(s), 45, 86, -4, null, { short: true }),
  haze: lead((s) => P.haze("strings", s), 43, 76, -9, "breathes"),
  "warm haze": lead((s) => P.haze("warm", s), 43, 76, -9, "breathes"),
  "glass haze": lead((s) => P.haze("glass", s), 48, 84, -9, "breathes"),
  "808": lead((s) => P.sub808({ drive: 2.8, ring: 1.6, ...s }), 28, 47, -4, null, { bass: true }),
  "torn 808": lead((s) => P.sub808({ drive: 4, ring: 1.2, ...s }), 28, 47, -4.5, null, { bass: true }),
  reese: lead((s) => P.reese({ open: 420, sub: 0.8, ...s }), 28, 47, -6, null, { bass: true }),
  "wide reese": lead((s) => P.reese({ detune: 0.012, open: 700, drive: 3.4, sub: 0.7, ...s }), 28, 47, -6.5, null, { bass: true }),
  acid: lead((s) => P.acid({ octave: 1, ...s }), 28, 52, -5, null, { bass: true }),
  "bass guitar": lead((s) => P.bass({ grit: 0.7, ...s }), 28, 50, -5, null, { bass: true }),
  tuba: lead((s) => P.tuba(s), 29, 50, -5, null, { bass: true }),
  contrabass: lead((s) => P.contrabass({ octave: 1, ...s }), 28, 50, -4, null, { bass: true }),
  "chug guitar": lead((s) => P.guitar("chug", s), 28, 60, -6, null, { riff: true }),
  "wall of guitars": lead((s) => P.guitar("wall", s), 28, 60, -6, null, { riff: true }),
  "fuzz guitar": lead((s) => P.guitar("fuzz", s), 28, 60, -6, null, { riff: true }),
  "black guitars": lead((s) => P.guitar("black", s), 40, 67, -6.5, "storms", { riff: true, picked: true }),
  "doom guitar": lead((s) => P.guitar("doom", s), 28, 60, -7, null, { riff: true }),
};
/** The drummers: a kit and how loud it stands. */
export const KITS = {
  "broken amen": ["break", -2.5, 0.4], "studio kit": ["studio", -2.5, 0.35], "metal kit": ["metal", -3, 0.35], "wooden kit": ["wood", -3, 0.35], "cellar kit": ["cellar", -3, 0.3], "kit in a hall": ["hall", -3.5, 0.35],
  "small room kit": ["room", -3, 0.35], "pressed kit": ["press", -3, 0.4], "steel kit": ["steel", -3.5, 0.35], "blast kit": ["blast", -3.5, 0.4], "heavy kit": ["tight-heavy", -3, 0.4],
  "drum machine": ["machine", -4, 0.3], "tight machine": ["tight", -5, 0.25], "dusty machine": ["dusty", -4.5, 0.3], "wide machine": ["wide", -5, 0.25], gabber: ["gabber", -8, 0], "marching drums": ["march", -3, 0.2],
};
const of = (test) => Object.keys(INSTRUMENTS).filter((name) => test(INSTRUMENTS[name])), real = ["broken amen", "studio kit", "metal kit", "wooden kit", "cellar kit", "kit in a hall", "small room kit", "pressed kit", "steel kit", "blast kit", "heavy kit"];
const melodic = of((x) => !x.bass && !x.riff);
/** The seats, by the names they have at the desk: what the page calls them, and who can sit there. */
export const SEATS = {
  tune: { says: "the tune", could: melodic }, hush: { says: "the tune, softly", could: melodic },
  bed: { says: "chords", could: of((x) => !x.bass && !x.riff && x.low <= 56) }, arp: { says: "broken chords", could: of((x) => x.short) }, counter: { says: "the answer", could: melodic },
  low: { says: "bass", could: of((x) => x.bass) }, deep: { says: "second bass", could: of((x) => x.bass) }, riff: { says: "riff", could: of((x) => x.riff) },
  amen: { says: "breaks", could: real }, other: { says: "second breaks", could: real }, stomp: { says: "stomp", could: ["gabber", "heavy kit", "marching drums"] }, tops: { says: "hats and claps", could: ["drum machine", "tight machine", "dusty machine", "wide machine"] },
};
/** What the listener's own recording has at the desk. */
export const OWN = { voice: "the singer", record: "the record", rest: "its band" };

/** The bands. Where there are several names one is drawn. `hall`: the room they stand in, `echoes` in beats; `likes`: ways of drumming and playing they are given to. */
export const BANDS = [
  { name: "a chapel on fire", tune: ["organ", "horns"], hush: ["choir", "soprano"], bed: ["choir", "organ"], arp: ["harpsichord", "harp"], counter: ["trumpet", "violins"], low: ["reese"], deep: ["808", "contrabass"], riff: ["black guitars"], amen: ["kit in a hall", "metal kit"], other: ["blast kit"], stomp: ["gabber"], tops: ["wide machine"], hall: { seconds: 4.2, dark: 0.5 }, echo: { beats: 3 / 4, again: 0.4 } },
  { name: "a toy shop at night", tune: ["supersaw", "bells"], hush: ["music box"], bed: ["glass haze", "warm haze"], arp: ["glockenspiel", "xylophone"], counter: ["square lead", "recorder"], low: ["808"], deep: ["wide reese"], riff: ["chug guitar"], amen: ["broken amen"], other: ["pressed kit"], stomp: ["gabber"], tops: ["tight machine"], hall: { seconds: 2.4, dark: 0.35 }, echo: { beats: 1 / 2, again: 0.35 } },
  { name: "a court gone mad", tune: ["violins", "harpsichord"], hush: ["harpsichord", "flute"], bed: ["cellos", "harpsichord"], arp: ["harpsichord", "harp"], counter: ["trumpet", "violin"], low: ["reese", "contrabass"], deep: ["torn 808"], riff: ["fuzz guitar"], amen: ["wooden kit"], other: ["studio kit"], stomp: ["marching drums", "gabber"], tops: ["tight machine"], hall: { seconds: 2.8, dark: 0.4 }, echo: { beats: 3 / 4, again: 0.3 } },
  { name: "a garage with the door shut", tune: ["lead guitar"], hush: ["old piano", "electric piano"], bed: ["wall of guitars", "supersaw"], arp: ["plucks"], counter: ["saw lead", "trumpet"], low: ["bass guitar"], deep: ["torn 808"], riff: ["chug guitar", "wall of guitars"], amen: ["metal kit", "heavy kit"], other: ["small room kit"], stomp: ["heavy kit"], tops: ["dusty machine"], hall: { seconds: 1.8, dark: 0.4 }, echo: { beats: 1, again: 0.3 } },
  { name: "a forest in winter", tune: ["tremolo guitar"], hush: ["erhu", "violin"], bed: ["choir", "haze"], arp: ["dark bells", "koto"], counter: ["horns", "choir"], low: ["reese"], deep: ["808"], riff: ["black guitars"], amen: ["blast kit"], other: ["cellar kit"], stomp: ["gabber"], tops: ["wide machine"], hall: { seconds: 3.8, dark: 0.55 }, echo: { beats: 3 / 4, again: 0.45 } },
  { name: "a parade that took a wrong turn", tune: ["trumpet", "trombones"], hush: ["accordion", "recorder"], bed: ["horns", "accordion"], arp: ["xylophone", "glockenspiel"], counter: ["trombones", "flute"], low: ["tuba"], deep: ["torn 808", "808"], riff: ["fuzz guitar"], amen: ["studio kit", "steel kit"], other: ["broken amen"], stomp: ["marching drums"], tops: ["tight machine"], hall: { seconds: 2, dark: 0.35 }, echo: { beats: 1 / 2, again: 0.3 } },
  { name: "a rave in a swimming bath", tune: ["hoover", "supersaw"], hush: ["piano", "glass haze"], bed: ["rave organ", "supersaw"], arp: ["plucks", "piano"], counter: ["square lead", "soprano"], low: ["acid"], deep: ["wide reese"], riff: ["chug guitar"], amen: ["broken amen", "pressed kit"], other: ["steel kit"], stomp: ["gabber"], tops: ["drum machine"], hall: { seconds: 3.2, dark: 0.3 }, echo: { beats: 3 / 4, again: 0.42 } },
  { name: "the last bus home", tune: ["dark bells", "square lead"], hush: ["electric piano", "music box"], bed: ["haze", "warm haze"], arp: ["bells", "koto"], counter: ["flute", "theremin"], low: ["808", "torn 808"], deep: ["reese"], riff: ["doom guitar"], amen: ["cellar kit", "broken amen"], other: ["small room kit"], stomp: ["gabber"], tops: ["dusty machine", "drum machine"], hall: { seconds: 3, dark: 0.5 }, echo: { beats: 3 / 4, again: 0.48 } },
  { name: "a carnival in the rain", tune: ["accordion", "steel pan"], hush: ["steel pan", "harp"], bed: ["brass stab", "accordion"], arp: ["xylophone", "steel pan"], counter: ["violin", "trumpet"], low: ["torn 808"], deep: ["bass guitar"], riff: ["wall of guitars"], amen: ["wooden kit", "steel kit"], other: ["broken amen"], stomp: ["marching drums", "gabber"], tops: ["drum machine"], hall: { seconds: 2.2, dark: 0.4 }, echo: { beats: 3 / 4, again: 0.36 } },
];

/** Who sits where: the band's own by chance, the listener's by his `wishes` (`{ seat: name }`). */
export function seated(band, rand, wishes = {}) {
  return Object.fromEntries(Object.entries(SEATS).map(([seat, { could }]) => { const own = rand.pick(band[seat]); return [seat, could.includes(wishes[seat]) ? wishes[seat] : own]; }));
}
/** The player for a seat, at the desk. */
export function playerFor(seat, name) {
  if (KITS[name]) { const [kit, level, press] = KITS[name]; return P.drums(kit, { level: level - (seat === "tops" ? 1 : 0), press, room: -34 }); }
  const { make, level } = INSTRUMENTS[name], quieter = { arp: -3, bed: -2.5, counter: -1.5, riff: -1, hush: -0.5 }[seat] ?? 0;
  return make({ level: level + quieter, duck: { bed: 0.35, riff: 0.2, low: 0.4, deep: 0.4, arp: 0.15 }[seat] ?? 0.12, ...(INSTRUMENTS[name].bass ? {} : { room: { bed: -10, hush: -9, riff: -22 }[seat] ?? -13, echo: { arp: -12, counter: -14, hush: -14 }[seat] ?? -20 }) });
}
