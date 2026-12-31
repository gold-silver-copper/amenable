# Working on breed

A song is dropped, remixes of it are bred, and the listener is the selection. README.md says how it hangs together.

- `song/` hears a song and lays it on the grid. `breed/` is the language, the score, the critic and the search. `play/` makes the sound. `page/` is what one sees. `sound/` is Muzyka's: drums, basses, DSP.
- `bakeoff.js` is the same code as the page's, without a page.
- A new word goes into the grammar in `breed/words.js` with the types of its inputs, and what it means into `words.js` (a knife, a beat) or `score.js` (a scene). It must mean something for every input: nothing that is grown may fail.
- The critic says what is wrong, never what is good. A new way to be wrong is first planted (`test/planted.js`), then heard.
- What is measured to compare (`test/unknown.js`) may not be used in the app.
- The same song, parts and seed give the same samples in one engine. No `Math.random` but in the page.

Two spaces, double quotes, semicolons, long lines are fine. Comments are short plain sentences on why. Names are what a musician would say. Delete what is no longer used.
Commit as the configured git user, with no AI credits or trailers. Tests, renders and benchmarks run in CI (`.github/workflows/ci.yml`); locally only `node --check`.
