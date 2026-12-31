# amenable: the remix is a program

Drop a song. A ghost listens to it, writes a breakcore remix of it as a JavaScript program, and rewrites that program bar by bar while it plays. Every change you hear
is a commit you see. In the program the song is a tape, and beside it are drums, a reese, an 808 and whoever else is asked: those are made as they are needed, and
the only recording there is, is yours. It stays on your device.

    node serve.js             # http://localhost:8080
    node serve.js 8443 --lan  # for a telephone: https, with a certificate of its own

**Take the keyboard.** Click into the code, or press `e`: the ghost waits. What you type is heard from the next bar. A slip is told in one line and the music goes on.
Enter in the line below names your commit; Escape gives it back, and he goes on where he was. What you save is what stands there.
Space plays, the arrows go from commit to commit, `n` writes another remix, `s` saves a WAV.

## A program

    const bpm = 176  // it came in at 128
    const key = "c minor"
    const heat = 1

    const hook = bar(33)     // 1:01
    const way = [1, -1, 3, 0]

    const snip = (at, times = 4) =>
      slice(at, { times })

    const mouth = tape("voice", { up: 3 })
      .play(
        run(hook, 12),
        from(hook + 12, [0, snip(0), 2, snip(2, 8)]),
      )

    const amen = drums("break")
      .ride(n => n % 2 === 0)
      .kick([0, 2, 10, 11, 16, 18, 26])
      .snare([4, 12, 20, 30])
      .record(138)
      .play([0, 1, snip(2), 3, 10, 5, 6, snip(6, 6)])

All of Muzyka's language is there (its README has it). New are the words for the song's own tape:

| | |
|---|---|
| `tape("voice", { up, worn, crush })` | a machine with the song on it: `all`, `voice`, `drums`, `bed` (neither), `band` (no voice), `groove` (no drums) |
| `bar(33)` | where the song's 33rd bar begins, in eighths; `const each = 2` says one of its beats lasts two of ours |
| `run(at, 16)` | from there on as it goes, for sixteen eighths; a bare number is one eighth |
| `slice(at, { times, back, up, climb, long, slow, crush })` | one piece, and what is done to it |
| `from(hook, [0, 0, 2, null])` | a list counted from a place |
| `zoom(at)` `stagger(at)` | the same piece closer and closer until it is a tone; again before it is over |
| `brake(at)` `spin(at)` `nothing(8)` | a hand on the reel, one let go, and silence |

`cut`, `back`, `stairs`, `half` and `rust` are no words of the kit: each program defines them for itself, by names of its own, so one can read what they do and change it.

## How it works

    file ── hear/ ── what is true of the song ── write/ ── a program and its commits ── ghost/ ── a score ── engine/ ── sound
              └─────────────── the song on its tape ──────────────────────────────────────────────────┘

- **hear/** reads the file, has the net take the voice and the drums out (`band.js`), or guesses at them (`split.js`), and listens (`ear.js`): every beat where its stroke really begins, though
  they drift; the bar; the key, the tuning and a chord a bar; which eighths a word begins on; and places: the hook (what comes again, is loud and is sung), a verse, what is quiet.
- **write/** is the author. He picks a form, a tempo near one of the song's own multiples, a kit, a bass and a tongue for this seed, keeps a sheet of everybody in the program (`sheet.js`),
  and each scene and each change to it is a commit with the whole text. Where he cuts a voice he cuts at its words; the bass has the chords of the bars that are on the tape above it.
- **ghost/** is Muzyka's: it runs a text, lights what sounds, animates the edit. `song.js` turns commits into plain numbers.
- **players/reel.js** is the tape machine. Time and pitch are two things there: a head follows the song's beat map, and where it has strayed it jumps to the place about there that
  sounds most like where it is. What is struck in the song is laid on our beat anew each time.
- **A text never meets the song.** It runs in a frame without an origin and without a network, in a worker that can be ended, and what comes out is numbers. Those are played by another worker
  that has the song and runs no text.
- `bakeoff.js` and the page call the same functions (`remix.js`, `ghost/song.js`, `engine/render.js`). What is heard live, saved, and judged are the same samples of the same text.

Without the net, WebGPU or cross-origin isolation it still works: the voice is guessed at, and the song is copied to the player rather than shared.

## Checking it

Everything that computes runs in CI, by hand on a branch: `gh workflow run ci.yml --ref BRANCH` (`-f only=laws`, `browser`, `songs`, `net`).

- `npm test`: every text of every commit for songs of many shapes and seeds; the tape on the beat; the ear on songs whose beats are known; the contract.
- `node test/browser.js song.mp3`: a real Firefox, from a file to a remix that plays, is typed into, and is saved; with the net and without.
- `node test/examples.js out trap/2`: remixes as files, with their programs and numbers: loudness by section, who is how loud, holes, strokes on the grid; and for a song whose score is known, how well it was heard.
