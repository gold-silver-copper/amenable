# By ear

Drop a song. A band that nobody has heard of learns it by ear and plays it as breakcore, around its own singer. All of it happens in the browser: nothing is sent anywhere.

    node serve.js             # http://localhost:8080
    node serve.js 8443 --lan  # for a telephone

There is nothing to install and nothing is built.

## The idea

A remix that only cuts a recording can say what the recording says and nothing else. This one knows the song: its beat and bars, its chords, its bass, its tune, how it is built. So its notes are its
own to play with. A drop can be the listener's own chorus played by horns, tremolo guitars and a broken amen, over another bass and other chords, with an answer in each place where the singer breathes;
the last one lies higher than all before; a scene can lose half a beat from every bar. The recording comes and goes among them: whole, over a telephone, in ribbons, only its singer, or not at all.

And a wrong note in public is worse than none. All that is heard is heard with how sure it is, and where that is too little the band does not guess: the recording itself has the tune there, and they play
about it. The page says which scenes those are ("what they heard").

## How it works

    ear/hear.js        a song -> what is known of it
      apart.js, parts.js, gpu.js     the net (SCNet) that takes the singer and the drums out, in a worker; guess.js if it cannot be had
      beat.js          strokes, the pace from what comes round, beats (Ellis 2007) and a curve through them; bars of three or four
      chords.js        notes look by look, tuning, a chord for each beat, key, bass
      tune.js          a singer's pitch (McLeod and Wyvill 2005) or whoever leads in a band; then notes on the song's sixteenths
      form.js          bars by fours, which are alike, which eight are the hook
    band/arrange.js    what is known, and a number -> a score
      cast.js          who can be in the band, and nine bands          forms.js   the scenes, as words, and their orders
      lines.js         tunes, basses, riffs, answers, other chords     beats.js   breaks, and how a tape of them is cut
      cuts.js          the scissors for the recording                  takes.js   the recording on the band's beat and in its tuning
    band/play.js       the score, a second at a time
    music/ players/ engine/    Muzyka's: phrases, sixty instruments, the desk (three small changes: a take of a recording is a tape)
    page/              the page, and its worker
    bakeoff.js         a song in, a remix out: what the page runs, for Node

**The recording fits the band, not the band the recording.** A take is so many beats of the song, each brought to exactly as long as the band's (so a song may drift) and to its tuning. It is played faster
by as much as it is to be higher, which costs nothing; what is left is found by going on, now and then, from a place near by that sounds as if it were the next. After that it is a tape like the drummer's, and
all that can be done to an amen can be done to a singer.

**A number is a band, an order of scenes and what they do.** Of bands, orders and scenes each song has a sequence of its own, and the number says where it begins: so two numbers one after another never
share a band, an order or a first drop.

**The listener may swap** who sits on a seat, or silence one. The notes stay, and what plays goes on where it is as soon as there are four seconds of the new one.

## Checking

Everything is checked by `.github/workflows/ci.yml` (`gh workflow run ci.yml --ref BRANCH`):

    npm test                                       # laws: the contract, the ear on made-up songs, the band's lines
    node test/truth.js LANTERN breakcore 5 net     # a whole song whose every note is written down: what is right of what was heard, and its remixes measured
    node test/browser.js SONG.mp3                  # the page in a Firefox, with the net and from a bare server without it
