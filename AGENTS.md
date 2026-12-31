# Working on Splice

- The song that is dropped is the only recording there ever is. What it lacks is mathematics (`players/`, from Muzyka).
- `listen/` finds things out, `make/` decides, `play/` sounds, `page/` shows. `make/` never touches a sample of the result, `play/` never decides.
- Whatever takes long is a generator that yields how far it is, so that it can be called off. Nothing uses `Math.random`.
- Whatever reads the song goes by its atoms where it can, tells the map (`lights`), and leaves out what is banned.
- `test/laws/` are invariants, never frozen output.

Style: two spaces, double quotes, semicolons, long lines are fine. Comments are short plain sentences on why. Names are what a musician would say. No compatibility layers.
Commit as the configured git user, with no AI credits or trailers. Nothing that computes runs on anybody's desk: locally read, write, `node --check`; all else is CI's.
