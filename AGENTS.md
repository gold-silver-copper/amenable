# Working on amenable

One page that does one thing: an MP3 or a WAV in, a breakcore remix out. It borrows a little from
trap and witch house (no dubstep: the owner had it taken out), but there is no genre to choose, and there are no knobs. No runtime dependency, no build step, no framework, no WASM, no server that is sent anything.

- The track somebody drops is the only recording there ever is. Drums and bass are
  mathematics (`players/`). No break of anybody's is copied, by ear or otherwise.
- `remix/` is the work, `studio/` the page, `players/` drums and DSP, `test/laws/` invariants, never frozen output.
- Whatever takes long is a generator that yields how far it is, so that it can be called off.
  Nothing uses `Math.random`: the same file and take give the same samples.
- Memory is bounded by `LONGEST` in `remix/file.js`: one track at a time is in the worker, and
  finished remixes are on the disk (`studio/store.js`).
- What is heard and what is saved are the same file.

## Style

Two spaces, double quotes, semicolons, long lines are fine. Comments are short
plain sentences on why. Names are what a musician would say. Delete what is no
longer used; no compatibility layers. Commit as the configured git user, with
no AI credits or trailers.

Nothing that computes runs on anybody's desk: no renders, measurements or tests, by the
owner's order. Locally: read, write, `node --check`. Everything else is a job of CI.
The one exception is `test/own.js`, for songs somebody owns and has asked to have tried: those never leave his disk, so
they are run there, `nice`, and what comes of them stays in out/.
