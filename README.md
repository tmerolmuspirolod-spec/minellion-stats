# minellion-stats

Puts your minellion.io games on https://merolmuspi.dev. Comes as a userscript and as a browser extension.

## What it sends

When you join a game, the game opens its own stream at `/api/party/events?code=..&id=..&key=..`. This takes those three values and sends them to the site:

- `code` is the room.
- `id` and `key` are your seat in it.

With them the site opens a read only copy of the game's stream and records the game.

It also asks the site for a random token once, to tell your games apart, and for a one time sign in link when you press Settings.

On the site you choose what your page shows, or hide it.

## Skip in queue

Players you skip in the ranked queue: when one of them is in a ranked match, it leaves before the game starts and queues again. It uses the game's own button for that, the one it shows after a ranked game. Leaving before the start costs no rating. Add them on the Me page on merolmuspi.dev (Skip in queue, a search over known players), in the extension's popup or with Skip in queue in the userscript menu. Whichever was changed last wins when you visit the site. It also finds them under a new name: the game gives every player a mark that stays the same, and the marks of the players in your ranked rooms are kept with their names. For players you have not met it gets the list of name changes from the site at most once an hour, the same list for everyone. The list and the marks stay in your browser and are never sent anywhere.

## Install

Userscript: install Violentmonkey or Tampermonkey, then open https://merolmuspi.dev/minellion-stats.user.js. Settings and Pause are in the userscript manager's menu.

Extension, Chrome: download https://merolmuspi.dev/minellion-stats-ext.zip, unzip it, open `chrome://extensions`, turn on Developer mode and press Load unpacked. Its button shows the last game it sent, with Pause and Settings.

| Path | What |
| --- | --- |
| `minellion-stats.user.js` | The userscript |
| `extension/page.js` | Runs in the game's page, catches the stream address |
| `extension/bridge.js` | Passes the seat to the background script |
| `extension/background.js` | Sends it, and asks for sign in links |
| `extension/popup.*` | The button: last game sent, Pause, Settings |
