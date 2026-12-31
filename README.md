# Splice

The song is the instrument. Drop an MP3 or a WAV: it is taken to pieces, some hundred to some thousand of them, each syllable, each struck drum, each pluck, chord, breath
and tail, and what comes back is breakcore played on those pieces. Its hook goes through whole again and again, so one knows which song it is. The page shows the
song as a map on which alike lies by alike; the pieces that sound burn, any of them can be touched and heard, banned or favoured, and the next remix obeys. No file leaves the device.

    node serve.js             # http://localhost:8080
    node serve.js 8443 --lan  # for a telephone: https, with a certificate of its own

There is nothing to install and nothing is built. The net that tells a voice from drums comes with it (`models/`, `vendor/ort/`, both MIT).

## What becomes of a song

1. **Told apart** (`net/`). The net gives the voice and the drums; the rest is the bed. Where it cannot be had they are guessed at (`listen/stems.js`): what is struck
   stands upright in a spectrum, what is held lies flat, and whoever leads stands in the middle.
2. **Heard** (`listen/`). The beat at each moment, though it drifts, to the millisecond; fours or threes, and the ones; tuning, key, and the chord under each beat; which four bars
   it keeps coming back to.
3. **Cut** (`listen/atoms.js`). Each piece from the sample at which it begins, with what it is: its kind, its note, how bright, how struck, how loud, how long, how it begins and
   how it ends, its beat, its phrase. `listen/map.js` lays them out.
4. **Built upon** (`make/kit.js`, `held.js`, `bass.js`). Three drum kits, each drum some of the song's own strokes, tuned and shaped, over one of
   [Muzyka](https://github.com/gold-silver-copper/muzyka)'s modelled drums, the more of that the less the song has. An instrument out of one held vowel, going round where it is likest
   itself. A bass whose wave is the song's lowest note and whose throat is one of its vowels. Risers out of its noise.
5. **Written** (`make/plot.js`, `write.js`). A plot is a row of scenes by a small grammar. In each scene the hook is said whole, or put together anew: a rhythm asks for
   syllables at a pitch and of a length, and `make/search.js` finds the row of atoms that answers best and whose joins are heard least (neighbours in the song are no join at all,
   so words stay words). A knife (`make/knife.js`) makes the same cuts in the song and in the break: stutters, stairs, staggers, mirrors, zooms.
6. **Played** (`play/`). Five buses, each made as loud as its scene wants it against the others; bed and bass give way to the drums; quiet scenes lie some twelve dB under loud ones.

The song is sped up or slowed to 160 to 206 BPM as a tape is, pitch and all, by a third or so at most, and everything else is tuned to that. The same song, seed and choices
give the same remix. Seeds that follow each other are dealt other plots, kits, paces, blocks and atoms.

`bakeoff.js` is all of it without a page: `remix({ l, r }, { parts, seed, ban, favour })`.

## Checking

Everything that computes runs in CI (`gh workflow run ci.yml --ref BRANCH`, or with `-f only=laws`):

    npm test                              # laws: of listening, of scores, of what comes out
    node test/songs.js LANTERN trap 2 1,2 # whole songs whose beats are known, remixed and measured, into out/songs
    node test/browser.js SONG.wav         # the page in a Firefox: file, remix, choices, saved WAV; with the net and without
