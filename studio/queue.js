// The songs somebody has dropped, and who is worked on. There is one worker, and it holds one track, for a
// track is large; so songs take turns, and one that is asked for again is opened again. What is heard meanwhile
// is none of its business: a remix that is done is a file.
import { Unfit } from "../remix/file.js";

export class Queue {
  /**
   * `post(message, hand)` sends to the worker, `read(file)` gives what is opened (`{ file }` or `{ l, r }`, and `cut`).
   * `tell(what, song, more)` hears `"changed"`, `"made"` with the remix and its file, and `"wrong"` with why.
   */
  constructor({ post, read, tell }) { Object.assign(this, { post, read, tell, songs: [], job: null, held: null, asked: 0 }); }

  /** Takes a file, to be remixed when its turn comes. */
  add(file) {
    const song = { name: file.name.replace(/\.(mp3|wav|wave)$/i, ""), file, track: null, remix: null, wants: 1, soon: false, stage: null, part: 0 };
    this.songs.push(song);
    this.go();
    return song;
  }
  /** Asks for a take of a song there is a remix of already: that comes before any song still waiting. */
  want(song, take) { Object.assign(song, { wants: take, soon: true, stage: null, part: 0 }); this.go(); }
  /** Calls off what is wanted of a song. What there is of it stays. */
  stop(song) {
    Object.assign(song, { wants: 0, stage: null, part: 0 });
    if (this.job?.song === song) this.free();
    this.tell("changed", song);
    this.go();
  }
  remove(song) {
    this.songs = this.songs.filter((s) => s !== song);
    if (this.held === song) { this.held = null; if (this.job?.song !== song) this.idle(); }
    this.stop(song);
  }
  /** (The worker drops whatever it does, once a newer message has come.) */
  free() { this.job = null; this.asked++; this.post({ id: this.asked, does: "nothing" }); }
  /** The worker lets go of a track nobody will ask for again. */
  idle() { if (!this.job) this.post({ id: ++this.asked, does: "close" }); }

  /** Begins with the next, if nobody is worked on. */
  go() {
    if (this.job) return;
    const song = this.songs.find((s) => s.wants && s.soon) ?? this.songs.find((s) => s.wants);
    if (!song) return;
    const job = this.job = { song, id: ++this.asked };
    song.stage = "read"; song.part = 0;
    this.tell("changed", song);
    if (this.held === song) return this.take();
    this.held = null;
    // (The last track goes before the next one is read: two would be too much for a telephone.)
    this.post({ id: job.id, does: "close" });
    this.read(song.file).then(({ hand = [], cut = false, ...sound }) => {
      if (this.job !== job) return;
      job.cut = cut;
      this.post({ id: job.id = ++this.asked, does: "open", ...sound }, hand);
    }).catch((error) => {
      if (this.job !== job) return;
      if (!(error instanceof Unfit)) console.error(error);
      this.fail(error instanceof Unfit ? error.message : "That file could not be read. Drop it again, or try another.");
    });
  }
  take() { const { job } = this; job.song.stage = "remix"; job.song.part = 0; this.post({ id: job.id = ++this.asked, does: "take", take: job.song.wants }); }
  fail(why) {
    const { song } = this.job;
    Object.assign(song, { wants: 0, soon: false, stage: null });
    this.free();
    if (!song.remix) this.songs = this.songs.filter((s) => s !== song);
    this.tell("wrong", song, why);
    this.go();
  }
  /** What the worker says. */
  hear(data) {
    const { job } = this;
    if (!job || data.id !== job.id) return;
    const { song } = job;
    if (data.stage) { song.stage = data.stage; song.part = data.part; this.tell("changed", song); }
    else if (data.wrong) this.fail(data.wrong);
    else if (data.track) { this.held = song; song.track = { ...data.track, cut: data.track.cut ?? job.cut }; this.take(); }
    else if (data.remix) {
      this.job = null;
      Object.assign(song, { wants: 0, soon: false, stage: null });
      this.tell("made", song, { remix: data.remix, file: data.file });
      this.go();
    }
  }
}
