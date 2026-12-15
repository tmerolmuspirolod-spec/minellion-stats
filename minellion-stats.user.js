// ==UserScript==
// @name         minellion stats
// @namespace    https://merolmuspi.dev
// @version      0.1.0
// @description  Sends your seat in a minellion.io game to merolmuspi.dev, which records the game for your stats page
// @match        https://minellion.io/*
// @run-at       document-start
// @inject-into  page
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        GM_openInTab
// @connect      merolmuspi.dev
// @connect      localhost
// @updateURL    https://merolmuspi.dev/minellion-stats.user.js
// @downloadURL  https://merolmuspi.dev/minellion-stats.user.js
// @noframes
// ==/UserScript==

// What this sends:
//   POST /api/pair once, to get a random token for this browser.
//   POST /api/seat {code, id, key} when you join a game. code is the room, id and key are your
//     seat in it, the same three values the game puts in its own stream address. With them the
//     site opens a read only copy of that stream.
//   POST /api/login when you press Settings, for a one time sign in link.

(() => {
  "use strict";
  // a local copy of the site for testing: set the value "site" to http://localhost:8799 in the
  // userscript manager. Unset, it is the real site
  const SITE = GM_getValue("site", "https://merolmuspi.dev");
  const TAG = "[minellion stats]";
  const page = typeof unsafeWindow !== "undefined" ? unsafeWindow : window;

  const post = (path, body, token) =>
    new Promise((ok, fail) => {
      GM_xmlhttpRequest({
        method: "POST",
        url: SITE + path,
        headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
        data: JSON.stringify(body ?? {}),
        timeout: 15000,
        onload: (r) => {
          let v = {};
          try { v = JSON.parse(r.responseText); } catch {}
          r.status >= 200 && r.status < 300 ? ok(v) : fail(Object.assign(new Error(v.error || `HTTP ${r.status}`), { status: r.status }));
        },
        onerror: () => fail(new Error("could not reach the site")),
        ontimeout: () => fail(new Error("the site did not answer")),
      });
    });

  async function token() {
    let t = GM_getValue("token", "");
    if (!t) {
      t = (await post("/api/pair")).token;
      GM_setValue("token", t);
    }
    return t;
  }

  // with the token, and once more with a new one if the site no longer knows it
  async function call(path, body) {
    try {
      return await post(path, body, await token());
    } catch (e) {
      if (e.status !== 401) throw e;
      GM_setValue("token", "");
      return post(path, body, await token());
    }
  }

  const sent = new Set();
  async function sendSeat(seat) {
    const k = `${seat.code}/${seat.id}/${seat.key}`;
    if (sent.has(k) || GM_getValue("paused", false)) return;
    sent.add(k);
    for (let i = 0; i < 3; i++) {
      try {
        const r = await call("/api/seat", seat);
        console.info(TAG, `room ${seat.code}: ${r.status}`);
        return;
      } catch (e) {
        console.warn(TAG, e.message);
        if (e.status === 400 || e.status === 429) return;
        await new Promise((r) => setTimeout(r, 5000 * (i + 1)));
      }
    }
  }

  // The game opens /api/party/events?code=..&id=..&key=.. when you are in a room.
  const Native = page.EventSource;
  page.EventSource = class extends Native {
    constructor(url, init) {
      super(url, init);
      try {
        const u = new URL(String(url), location.href);
        if (u.origin === location.origin && u.pathname === "/api/party/events") {
          const q = u.searchParams;
          if (q.get("code") && q.get("id") && q.get("key")) sendSeat({ code: q.get("code"), id: q.get("id"), key: q.get("key") });
        }
      } catch {}
    }
  };

  GM_registerMenuCommand("Settings", async () => {
    try {
      const { url } = await call("/api/login");
      GM_openInTab(url, { active: true });
    } catch (e) {
      alert(`${TAG} ${e.message}`);
    }
  });
  GM_registerMenuCommand("Pause or resume", () => {
    const p = !GM_getValue("paused", false);
    GM_setValue("paused", p);
    alert(`${TAG} ${p ? "paused, games are not sent" : "on, games are sent"}`);
  });
})();
