# minellion-stats

Puts your minellion.io games on https://merolmuspi.dev. Comes as a userscript and as a browser extension.

## What it sends

When you join a game, the game opens its own stream at `/api/party/events?code=..&id=..&key=..`. This takes those three values and sends them to the site:

- `code` is the room.
- `id` and `key` are your seat in it.

With them the site opens a read only copy of the game's stream and records the game.

It also asks the site for a random token once, to tell your games apart, and for a one time sign in link when you press Settings.

On the site you choose what your page shows, or hide it.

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
