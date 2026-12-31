# amenable

Any song is. Drop an MP3 or a WAV and get it back as breakcore. Play it, go anywhere in it, have it
remixed again, save it as a WAV. Drop several, or a folder, and they are a
record: in its order, by the names written on them, under a sleeve that is cut once more with every song that is done. They
are remixed one after another while you listen; press one that is not done and it is next. All of them are one archive. It does nothing else, and no file ever leaves the device.

    node serve.js             # http://localhost:8080
    node serve.js 8443 --lan  # for a telephone: https, with a certificate of its own

There is nothing to install and nothing is built. What takes the band apart comes with it: a net of 23 MB (`models/`, MIT) and the engine it runs in,
15 MB (`vendor/ort/`, ONNX Runtime Web, MIT). It takes longer than a remix does, but only once for a song. Where a browser lends
the graphics chip (WebGPU) it is about three times as fast; for that there are the same net in another form, 38 MB, and an engine of 29 MB, and neither is
asked for elsewhere. In Firefox on Linux it has to be switched on: `about:config`, `dom.webgpu.enabled`. It began as a copy of [Lantern](https://github.com/gold-silver-copper/lantern)
(`db3aba6`), whose drums and DSP it plays; all the other genres are gone from it.

## What becomes of a track

1. **Read** (`remix/file.js`). A WAV is read a piece at a time and brought to 48 kHz. An MP3 is
   decoded by the browser. Of a longer track the first eight minutes are used.
2. **Heard** (`remix/listen.js`, `remix/phrases.js`). Its beat, though it drifts, its first beat, strokes, key and
   bass; then which bars are its hook, what answers them, what is unlike them and where it is quiet.
3. **Written** (`remix/write.js`, `remix/breaks.js`). A pace of 160 to 206 near which the track need hardly be bent. Two
   breaks nobody has played before, whose feet go where the track has its own. The remix goes the way the track goes:
   its parts in their order, a drop where it is loud and a breath where it is quiet (one too short for that is given a form).
   His voice and the drums are taken out of the band first, by a net that has learnt how (`remix/parts.js`, `remix/band.js`, `remix/gpu.js`: SCNet, by Tong and others, 2024). It knows only singers;
   where nobody sings, or no net can be had, whoever leads is guessed at (`remix/stems.js`). So the knife knows where he takes breath. It is said plainly, then with a finger on the record, then torn up; the knife waits for the gaps in it, and what the knife does to the track in
   a beat the drummer knows of in that beat.
4. **Played** (`remix/stems.js`, `remix/render.js`). Whoever leads is taken out of the track and goes on
   whole while the band under him is cut; the track's own drums are taken down where the breaks play. The
   first drop is played unheard, and the track is made as loud against the breaks as it should be. What
   is heard on the page and what is saved are one file.

It is breakcore. The knife is the instrument (`remix/tricks.js`): stairs, staggers, mirrors, a thumb on the reel, zooms, eighths
dealt anew, threes against four, sprints; each is done to the track and to the break at once. It borrows a little
(`remix/borrowed.js`): from trap an 808 that slides and hats that roll, from witch house a tape that is copied from its copy until
there are holes in it. Nine people make the remixes (`remix/makers.js`), a take each: one
does a little of all, and then there are jungle, speedcore, a butcher, drum machines, rust, sugar, a parade and a melted tape, each with drums, a pace, a pitch and
a shape of his own. How it winds up to a drop, comes into it and goes through it is dealt from a bag (`remix/turns.js`): nothing
comes again before everything else has been. Each has a scene of its own, and something of each is in the others.

The only recording in it is the one that is dropped. Drums and bass are worked out as they
are needed; the bass plays the notes the track's own bass stands on. The same file and take give the
same remix.

## Checking

    npm test                         # what has to be true of every score and sound
    node test/browser.js firefox     # the page as somebody uses it (with ws; or chrome, with playwright-core)
    npm run examples                 # out/listen: tracks, takes, and what a take must be better than

These run in CI (`.github/workflows/ci.yml`), which keeps the examples and pictures for a week.
