# amenable, live

Drop an MP3 or a WAV and somebody plays it to you as breakcore, at once. He has never heard it before: he begins as soon as he has its beat, and learns the rest while he plays.
Leave him alone and it is a whole concert, with a beginning and an end. Or put your hands on it. No file leaves the device.

    node serve.js             # http://localhost:8080
    node serve.js 8443 --lan  # for a telephone: https, with a certificate of its own

There is nothing to install and nothing is built.

## Hands

| | on the picture | key |
|---|---|---|
| **Tear** it, for as long as you hold | hold still | `t` |
| **Drop** | throw it | `d` |
| Let it **breathe**, for as long as you hold | pull down | `b` |
| **Heavier**, **stranger** | | `h`, `s` |
| **Let it sing**, back to **the hook** | | `v`, `k` |
| Stop, go on | | space |

He answers from the next beat on, but as a musician does: a drop in the middle of a bar gets a run-up, one on top of a drop gets a hole first, and the same wish twice is not answered twice alike.
Who is still being played with does not stop at the end of the evening.

All that was played is kept. Go back in it and it is the same, to the last sample. "Go on differently from here" branches off from that bar, and so does a hand on it there. "Save as WAV" has him play to the end and gives you the file.

## How it works

1. **Ears** (`ears/`). `glance.js` takes about a second: beats (a machine's to some ms, a hand's followed), how many of them a bar has, how loud it is where. Then he plays.
   `study.js` finds the notes, the key, what the bass stands on, the parts, and the four bars one goes home with. `singer.js` listens to what a net (SCNet, by Tong and others, 2024) told from the
   band, minutes later perhaps: when somebody sings, where he takes breath, each syllable and its note.
2. **The improviser** (`mind/`). `mind.js` is asked for one bar after another. It has a course for the evening (`scenes.js`: how hot, when, what for) and goes through it by phrases: a scene, a place
   in the song, a break nobody has played before (`groove.js`), a line for the bass, a figure that comes back at the same place so that it can be broken, and a way out that knows
   what comes next (`turns.js`). What it does to a tape is in `moves.js`: stutters, stairs, zooms, mirrors, staggers, a thumb on the reel. It remembers all it did and does not like to
   do it again soon. A voice is not cut in the middle of what it has to say, unless the scene is for that.
   All it is at is plain data, so it can be put back to any bar.
3. **The stage** (`stage/`). It plays events and knows no music: cuts at any speed, either way round, or drawn out with their pitch left alone; strokes and breaks from Muzyka's drums; one bass; a room, an echo, a
   worn tape, a master. `memento.js` keeps how everything stood at each beat to come.
4. **The show** (`show/`). `concert.js` has the score and the tape. `worker.js` plays some five seconds ahead, straight to the sound card's thread (`worklet.js`), past the page: a page that is stuck
   stops nothing. When a hand is put on it, stage and improviser are put back to the next beat not yet heard and play on from there; the new tape takes the old one's place on that beat, and if
   it came too late the old would go on until it is there.

Without the net, a graphics chip or shared memory it plays the song as one piece. For a judge, `bakeoff.js` has `remix(song, { parts, seed })`: one performance that nobody touches, by somebody who knows the song from the start.

The only recording is the one that is dropped. Drums and bass are worked out; the drums, the room and the filters are [Muzyka](https://github.com/gold-silver-copper/muzyka)'s.

## Checking

    npm test                    # what has to be true of ears, stage and performances
    node test/browser.js net    # the page in a real Firefox, from a file to a file; `none`: without the net
    node test/render.js LANTERN 2 parts trap/2   # whole performances of songs of which everything is known, measured
    node test/bench.js          # what a drum costs

These run in CI (`.github/workflows/ci.yml`), which keeps the performances, their pictures and the page's. Nobody who works on this can hear it, so `test/measure.js` says what an ear would notice.
