# breed

Drop a song. Four breakcore remixes of it fight for you, eight bars each, all in time with each other. Keep what is fire, throw out what is not: the next four come of your choice. One that is good
enough grows into a whole track, and is saved as a WAV. No file leaves the device, there is nothing to install and nothing is built.

    node serve.js             # http://localhost:8080
    node serve.js 8443 --lan  # for a telephone: https, with a certificate of its own

`1` to `4` go from one to another without a gap, `f` is fire, `x` is out, Enter breeds on, `g` grows the one that is heard, `a` makes a whole track unasked, space plays and stops, `s` saves. What you like can be held (its drums, how it is
cut, its bass, voice, band, tape or form) while the rest is bred on. What your choices say is remembered on the device, and the first litter of the next song is made of it.

## A remix is a sentence

It is a tree in a small typed language (`breed/words.js`), not a row of knobs:

    remix(near, with,
      tape(break, ghosts(3, amen), even), tape(cellar, half, slow),      two breaks: who plays what, recorded how fast
      at(last, stairs(8, up), hold(3, go)), fourth(go, dealt(2, go)), …  three knives
      low(torn, gallop, slide), …, hats(2, ends), …                      basses, tops
      call(a), said(3), cut(also(sung, back, a)), …                      how voice and band are treated, by which knife
      worn, drums, way(quiet(verse), arc(breath(8, next, half), rise(both(roll, climb), 2), drop(hook, unit(…), …)), …))

A knife is cells of an eighth, and says where each is taken from and what is done to it: rolled, turned round, run up a stair, stopped by hand, staggered. The same knife cuts break, voice and band, so what is given the same one is cut
together. Every change and every crossing gives a tree of the right type (`breed/language.js`), and every tree is a track for every song.

## What becomes of a song

1. **Heard** (`song/listen.js`): its beat, though it drifts, its bars in three or four, key, the notes its bass stands on, where syllables begin, its phrases and which of them is the hook.
2. **Laid on the grid** (`song/cloth.js`): voice, band and drums, each beat as long as every other to the sample, at 160 to 206 BPM, whichever bends it least. A net (SCNet; Tong and others, 2024) tells voice and drums from the band. It takes
   minutes, so on the page it works beside everything else, and until it is done, or where it cannot run, they are guessed at.
3. **Written** (`breed/score.js`): from a tree to every cut, stroke and bass note.
4. **Played** (`play/`): Muzyka's drums and basses, which are mathematics and no recordings (`sound/`), a strip each, rooms, a limiter. What is heard, what is saved and what the critic listens to are made in the same place.

## Who chooses

**The critic** (`breed/critic.js`) reads a score in a few thousandths of a second, and listens to eight bars in about half a second. He says what is wrong: off the beat, mud, flat, clicks, the same bar again, holes, not that song, no drop. He cannot say
what is fire. Each fault he knows is planted in good remixes by the tests (`test/planted.js`), and he has to hear it.

**The archive** (`breed/search.js`) keeps the best of each kind: how dense, how dark, how chopped, how much of the singer, how far the drop stands over the breath (MAP-Elites; Mouret and Clune, 2015). Corners of it that are as unlike as can be are
rendered, and compete with their neighbours and children.

**The listener** (`breed/litter.js`, `breed/taste.js`): what he keeps has the next litter, by crossing and change; one in four is a stranger. A small model learns which words and kinds speak for being kept, and makes those words likelier.

Without a listener `bakeoff.js` gives the `seed`-th remix of a run, each from another corner; after twelve, another run.

## Checking

All of it runs in GitHub's CI (`.github/workflows/ci.yml`, started by hand), and nothing on anybody's desk.

    npm test                                     # what has to be true
    node test/songs.js LANTERN trap 2 1 2 3      # remixes of a whole song of Lantern's, measured, into out/listen
    node test/compare.js LANTERN                 # the search against chance with the same work
    npm run test:browser                         # the page in a Firefox, with the net and without it

## What was measured

On four whole songs of Lantern's that were used for nothing before (trap, black metal, dubstep, witch house), 64 remixes each way, in four runs between which the app changed a little:

| the search against | by the critic | by `named` |
|---|---|---|
| remixes grown blind | 55 to 63 better | 40 to 45 better (p 0.03 to 0.001) |
| chance with the same readings, renderings and critic | 30 to 40: no difference that can be relied on | 29 to 32: no difference |

`named` is how often a tenth of a second of a remix is more like its own song than like another; the critic does not know it, and it was chosen to count before it was run. So the whole (search and critic) is better than chance, and most of that
is the critic. The search itself shows in the archive: with as many readings its kinds are better in 8 runs of 8, by what is hoped of a score. That does not yet reach the eight bars one hears, for a score foretells how it is judged only by 0.43 (rank
correlation, songs it was not told of; `test/calibrate.js`). The comparison was lost twice on other songs before the critic asked whether the song is heard over its drums; on these four it was run four times, with the same outcome.

A remix takes about a quarter of the song's length on one core. Nobody has listened to any of this but the critic.

## What it does not do well

- A hook is guessed by what is loud, comes again and is sung. In a song without a refrain it is some loud phrase.
- Without the net whoever stands in the middle is taken for the singer, and the cuts are less clean.
- A track nobody chose is heard in up to five of its drops, the best of four being taken: still, in 9 of the 12 tracks last measured one drop or more is one the critic finds fault with (clicks, or the song is hard to hear in it), and the notes say so.
- One that is grown by the listener is not heard by the critic beyond the eight bars he liked.
- Four remixes at once must share a pace, so the pace changes only between litters that come of nobody.
