// What a phrase can be: who plays, how, and how loud. A scene is a room the improviser goes into; what is done in it is decided there (mind.js).
//
// `heat` is where it is at home, 0 to 1; `song` how the song is there: `whole` (as it is, with its own drums), `band` (without them), `slow` (at half its speed), `cut` (in pieces);
// `voice`: `left` alone, `cut`, `solo`, `none`; `beat`: `break`, `half` (a trap beat, at half the pace), `stomp`, `flood`, `ticks`, `none`, `theirs` (the song's own drums, cut), `duel` (beats taken in turns with the song);
// `cuts` how much the knife does, `bass` which there may be, `knobs` how the desk stands.
export const SCENES = {
  bare: { heat: [0, 0.4], song: "whole", voice: "left", beat: "ticks", cuts: 0.12, bass: [], knobs: { song: -9.5, voice: -8.5, songLid: 6500, worn: 0.45, room: -6, duck: 0.1, drums: -9 }, say: ["the song by itself, on an old tape", "nearly nothing but the song", "it lets the song talk"] },
  solo: { heat: [0, 0.35], song: "shade", voice: "solo", beat: "none", cuts: 0.1, bass: ["808"], needs: "voice", knobs: { song: -17, voice: -7.5, songLid: 1600, worn: 0.4, room: -5, echo: -9, bass: -15 }, say: ["only the voice, and a room", "everybody else is sent out", "it puts its hands in its lap and listens"] },
  drown: { heat: [0.05, 0.45], song: "slow", voice: "slow", beat: "half", cuts: 0.2, bass: ["808"], knobs: { song: -8, voice: -7.5, songLid: 3800, worn: 0.75, room: -8, drums: -16, bass: -15, duck: 0.3 }, say: ["at half its speed, under water", "the tape is dying", "slow, as if remembered"] },
  trap: { heat: [0.3, 0.62], song: "band", voice: "left", beat: "half", cuts: 0.35, bass: ["808", "808", "rust"], knobs: { song: -3.5, voice: -1, drums: -11, bass: -11.5, songFloor: 130, worn: 0.25, duck: 0.35 }, say: ["half the pace, and an 808", "it leans back", "slow drums, fast hats"] },
  skip: { heat: [0.3, 0.66], song: "band", voice: "left", beat: "break", cuts: 0.3, bass: ["808", "reese"], knobs: { song: -3.5, voice: -2, drums: -13, drumsFloor: 240, bass: -13, songFloor: 80, duck: 0.25 }, say: ["a break in the next room", "light feet", "the break begins to run"] },
  theirs: { heat: [0.35, 0.75], song: "band", voice: "left", beat: "theirs", cuts: 0.55, bass: ["reese", "808"], needs: "drums", knobs: { song: 0.5, voice: 1.5, drums: -5, bass: -11, songFloor: 100, duck: 0.35 }, say: ["the song's own drummer, in pieces", "it cuts up their drummer"] },
  duel: { heat: [0.5, 0.86], song: "cut", voice: "cut", beat: "duel", cuts: 0.55, bass: ["rust", "acid"], knobs: { song: 3, voice: 3, drums: -6, bass: -10.5, songFloor: 60, duck: 0.2 }, say: ["the song and the break take turns", "question and answer", "one beat you, one beat me"] },
  puppet: { heat: [0.45, 0.9], song: "band", voice: "puppet", beat: "break", cuts: 0.45, bass: ["reese", "acid", "808"], knobs: { song: -0.5, voice: 2.5, drums: -8, bass: -11, songFloor: 130, duck: 0.35 }, say: ["it plays a word like a keyboard", "one syllable is made to dance", "it has found a word it likes"] },
  run: { heat: [0.66, 1], song: "band", voice: "left", beat: "break", cuts: 0.45, bass: ["reese", "808", "rust"], knobs: { song: 3, voice: 3.5, drums: -6.5, bass: -10.5, songFloor: 110, torn: 0.35, duck: 0.4 }, say: ["the whole break, the whole song", "it runs", "both at full speed"] },
  shred: { heat: [0.74, 1], song: "cut", voice: "cut", beat: "break", cuts: 1, bass: ["rust", "reese", "acid"], knobs: { song: 3, voice: 3, drums: -6, bass: -10.5, songFloor: 100, torn: 0.5, duck: 0.3 }, say: ["nothing is left whole", "it goes at it with scissors", "all of it is torn up"] },
  flood: { heat: [0.84, 1], song: "band", voice: "left", beat: "flood", cuts: 0.35, bass: ["reese", "rust"], knobs: { song: 3.5, voice: 3.5, drums: -8.5, bass: -11.5, songFloor: 140, torn: 0.4, duck: 0.25 }, say: ["a flood of kicks", "too many drums", "twice as many of everything"] },
  stomp: { heat: [0.78, 1], song: "cut", voice: "left", beat: "stomp", cuts: 0.5, bass: ["acid", "rust"], knobs: { song: 2.5, voice: 3, drums: -7, bass: -12.5, songFloor: 160, torn: 0.5, duck: 0.5 }, say: ["one big foot", "it stamps", "four to the floor, and the floor gives in"] },
  grind: { heat: [0.62, 0.95], song: "stabs", voice: "cut", beat: "break", cuts: 0.6, bass: ["rust", "rust", "reese"], knobs: { song: 2.5, voice: 1.5, drums: -7, bass: -8.5, songFloor: 150, torn: 0.5, duck: 0.3 }, say: ["the bass has the word", "it grinds", "something heavy is dragged across the floor"] },
};

/** How a concert can go: parts, each `[until which part of it, how hot, what for]`. `hook` is for what one goes home with. */
export const COURSES = {
  "two hills": [[0.06, 0.22], [0.11, 0.5], [0.25, 0.95, "hook"], [0.33, 0.6], [0.43, 0.3], [0.48, 0.55], [0.61, 0.9, "new"], [0.68, 0.08, "voice"], [0.75, 0.55], [0.93, 1, "hook"], [1, 0.2, "end"]],
  "no hello": [[0.1, 0.92, "hook"], [0.18, 0.12, "voice"], [0.3, 0.5], [0.42, 0.9, "new"], [0.52, 0.68], [0.6, 0.06, "voice"], [0.74, 0.95, "hook"], [0.81, 0.35], [0.95, 1, "hook"], [1, 0.25, "end"]],
  "the long stair": [[0.08, 0.15], [0.16, 0.34], [0.24, 0.52], [0.33, 0.8], [0.4, 0.98, "hook"], [0.48, 0.1, "voice"], [0.58, 0.62], [0.66, 0.8, "new"], [0.71, 0.3], [0.93, 1, "hook"], [1, 0.15, "end"]],
  "bad weather": [[0.05, 0.3], [0.14, 0.88, "hook"], [0.19, 0.16], [0.3, 0.96, "new"], [0.37, 0.4], [0.47, 0.82], [0.52, 0.08, "voice"], [0.62, 0.92, "hook"], [0.68, 0.45], [0.74, 0.12], [0.93, 1, "hook"], [1, 0.3, "end"]],
  "down, down, up": [[0.05, 0.4], [0.18, 0.96, "hook"], [0.29, 0.72, "new"], [0.39, 0.5], [0.5, 0.28], [0.6, 0.05, "voice"], [0.68, 0.4], [0.76, 0.75], [0.94, 1, "hook"], [1, 0.1, "end"]],
};
