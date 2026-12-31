// How the desk stands before anybody touches it: who is how loud, who sends how much to the room and the echo, and who gives way to the drums.

export const MASTER = { loud: 0.8, top: 0 };
export const HOUSE = {
  "reel all": { level: -3.5, room: -24, echo: -60, duck: 0.2 }, "reel band": { level: 0, room: -22, duck: 0.25 }, "reel groove": { level: 0, room: -22, duck: 0.22 },
  "reel bed": { level: -3, room: -19, echo: -60, duck: 0.26 }, "reel voice": { level: -1.5, room: -15, echo: -17, duck: 0.08, cut: 130 }, "reel drums": { level: -4, room: -24, duck: 0.1 },
  drums: { level: -4.0, press: 0.4, room: -60 }, "drums gabber": { level: -9.5, press: 0, room: -60 },
  "drums heavy": { level: -4.5, press: 0.4, room: -60 }, "drums studio": { level: -4.0, press: 0.35, room: -60 },
  "drums tight": { level: -6.5, press: 0.25, room: -60 }, "drums wood": { level: -4.5, press: 0.35, room: -60 },
  "drums press": { level: -4.5, press: 0.4, room: -60 }, "drums steel": { level: -5.0, press: 0.35, room: -60 },
  "drums machine": { level: -5.5, press: 0.3, room: -60 }, "drums room": { level: -4.5, press: 0.35, room: -60 },
  "drums hall": { level: -5.0, press: 0.35, room: -60 }, "drums blast": { level: -5.0, press: 0.4, room: -60 },
  "drums dusty": { level: -5.5, press: 0.3, room: -60 }, "drums wide": { level: -6.5, press: 0.25, room: -30 }, "drums cellar": { level: -5.0, press: 0.35, room: -60 },
  "drums hand": { level: -6.5, press: 0.3, room: -26 }, "drums march": { level: -6.5, press: 0.3, room: -26 },
  reese: { level: -8, duck: 0.4 }, sub808: { level: -8, duck: 0.4 }, wobble: { level: -8, duck: 0.45 }, acid: { level: 0, duck: 0.35 }, bass: { level: -7, duck: 0.35 },
  piano: { level: -4, room: -13, echo: -20, duck: 0.15 }, haze: { level: -12, room: -9, duck: 0.4 }, stab: { level: -10, room: -14, echo: -14, duck: 0.35 },
  "voice ah": { level: -8, room: -8, echo: -12, duck: 0.15 }, singer: { level: -7, room: -8, echo: -16, duck: 0.2 },
  choir: { level: -10, room: -7, duck: 0.3 }, witch: { level: -6, room: -8, echo: -12, duck: 0.15 }, scream: { level: -8, room: -12, echo: -14, duck: 0.2 },
  organ: { level: -12, room: -9, duck: 0.35 }, cello: { level: -6, room: -8, duck: 0.15 }, bell: { level: -5, room: -12, echo: -14 }, musicbox: { level: -5, room: -10, echo: -12 },
  strings: { level: -8, room: -9, duck: 0.2 }, harpsichord: { level: -5, room: -11, echo: -16, duck: 0.15 }, glockenspiel: { level: -7, room: -9, echo: -12 },
  violin: { level: -5, room: -7, echo: -14, duck: 0.1 }, flute: { level: -6, room: -8, echo: -12, duck: 0.15 }, koto: { level: -4.5, room: -9, echo: -14, duck: 0.15 }, harp: { level: -5, room: -9, echo: -14, duck: 0.15 },
};
