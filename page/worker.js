// The ear and the band, in a worker of their own. It is given a song once, `{ song, parts }`, and then asked for remixes of it, `{ id, seed, cast, mute, start }`; a newer wish ends the one before.
// It says `{ tell, part }` as it goes, `{ heard }`, and of a remix `{ begun, seats, notes }`, its `{ chunk }`s of a second, and `{ done, l, r }`; or `{ wrong }`.
import { arrange } from "../band/arrange.js";
import { play } from "../band/play.js";
import { hear } from "../ear/hear.js";

let heard = null, wanted = 0;
const tell = (part, words) => postMessage({ part, tell: words });
/** Lets what has been sent here in the meantime come in. */
const breath = () => new Promise((done) => { const { port1, port2 } = new MessageChannel(); port1.onmessage = () => { port1.close(); done(); }; port2.postMessage(0); });

async function remix({ id, seed, cast, mute, start }) {
  wanted = id;
  await breath();
  if (wanted !== id) return;
  const arranged = arrange(heard, seed, { cast, mute }), out = await play(arranged, {
    start, mute, tell, stopped: () => wanted !== id,
    begun: (shown) => postMessage({ id, begun: shown, seats: arranged.seats, notes: arranged.notes, title: `${arranged.band}` }),
    chunk: async (l, r, from) => { const a = l.slice(), b = r.slice(); postMessage({ id, chunk: from, l: a, r: b }, [a.buffer, b.buffer]); await breath(); },
  });
  if (out) postMessage({ id, done: true, l: out.l, r: out.r }, [out.l.buffer, out.r.buffer]);
}
onmessage = async ({ data }) => {
  try {
    if (data.stop) { wanted = -1; return; }
    if (data.song) { heard = hear(data.song, data.parts, tell); postMessage({ heard: { bpm: heard.bpm, key: heard.key.name, meter: heard.meter, sung: heard.sung } }); return; }
    await remix(data);
  } catch (error) { postMessage({ id: data.id, wrong: String(error?.message ?? error) }); }
};
