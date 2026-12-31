# Working on amenable, live

The remix is a performance that begins at once. It is breakcore. No runtime dependency, no build step, no framework, nothing fetched from anywhere, no recordings in the repository.

- `ears/` listens, `mind/` decides, `stage/` plays, `show/` runs it, `page/` shows it, `players/` are Muzyka's drums and DSP. `mind/` knows no samples but through `known.at`; `stage/` knows no music.
- Nothing uses `Math.random`. All chance is in `mind.s.luck`, all state of the improviser in `mind.s` (plain JSON), so a performance can be put back to any bar. State of the stage lies in arrays, typed
  arrays and plain fields, never in a closure or a Map, or `memento` could not put it back; mark what never changes with `stays`.
- Whatever takes long is a generator that yields how far it is.
- What was heard is never changed. What is heard, what is gone back to and what is saved are one tape.

## Style

Two spaces, double quotes, semicolons, long lines are fine. Comments are short plain sentences on why. Names are what a musician would say. Delete what is no longer used. Commit as the configured git user, with no AI credits or trailers.

Nothing that computes runs on anybody's desk: locally read, write, `node --check`. All else is a job of CI.
