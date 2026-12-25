# FreeCell

Classic FreeCell for iPhone. No ads, no accounts, works in flight mode. A sibling to Solitaire and Wattle.

Deals are numbered 1 to 32000 and match FreeCell on Windows, so an old favourite can be played again. All but one (11982) can be won.

## Put it on an iPhone

1. Open the game's web address in Safari.
2. Tap Share, then Add to Home Screen.
3. Open it from the new icon once while online. The menu says "Saved on this phone" when it's ready to fly.

## Working on it

Plain HTML, CSS and JavaScript with no build step. Any static host will do; GitHub Pages can serve the repository root.

- `engine.js`: rules, numbered deals and solver. `app.js`: the table, dragging, menus. `sw.js`: saves the game for offline play.
- Try it: `python3 -m http.server`, then open http://localhost:8000
- Test it: `node --test test/*.test.js`
- After changing any game file, run `node tools/stamp.js`, or phones that already have the game won't see the change.
