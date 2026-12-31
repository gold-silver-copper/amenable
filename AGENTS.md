# Working on By ear

Muzyka's manners hold here (its AGENTS.md): two spaces, double quotes, long lines are fine, comments are short plain sentences on why, names are what a musician would say. No build step, no
framework, no dependency, nothing fetched from another host. No recording is ever in this repository.

- What is heard says how sure it is. Whoever plays from it asks that first: a wrong note is worse than none.
- All chance comes from `random(seed)`, forked by name, so that one more draw in one place changes nothing in another. Never `Math.random`.
- A scene is words (`band/forms.js`), and only `band/arrange.js` knows what they mean. A new way to play is a new word, and a new scene is a row.
- Nothing that computes runs on anybody's desk: `node --check` here, and all else in CI.
