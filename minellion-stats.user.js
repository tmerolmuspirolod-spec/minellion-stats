// ==UserScript==
// @name         minellion stats
// @namespace    https://merolmuspi.dev
// @version      0.4.0
// @description  Sends your seat in a minellion.io game to merolmuspi.dev, which records the game for your stats page, and leaves ranked matches with players you skip before they start
// @match        https://minellion.io/*
// @match        https://merolmuspi.dev/*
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
//   GET /api/names at most once an hour: who changed their name, the same list for everyone.
// The players you skip in the ranked queue stay in this browser: on merolmuspi.dev it copies them
// from the site, where Skip in queue keeps them, and sends them nowhere. So do the marks that tell it
// who is who in your ranked rooms after a name change.

(() => {
  "use strict";
  // a local copy of the site for testing: set the value "site" to http://localhost:8799 in the
  // userscript manager. Unset, it is the real site
  const SITE = GM_getValue("site", "https://merolmuspi.dev");
  const TAG = "[minellion stats]";
  const page = typeof unsafeWindow !== "undefined" ? unsafeWindow : window;

  // the players you skip in the ranked queue: the same here and on the site, whichever changed last
  const keep = (list, t) => {
    if (!Array.isArray(list)) return;
    GM_setValue("skip", [...new Set(list.map((n) => String(n).trim().toLowerCase()).filter(Boolean))]);
    GM_setValue("skip_t", t || Date.now());
  };
  GM_registerMenuCommand("Skip in queue", () => {
    const v = prompt("Players to skip in the ranked queue, separated by commas. Ranked matches with them are left before they start.", GM_getValue("skip", []).join(", "));
    if (v != null) keep(v.split(","));
  });

  if (location.hostname !== "minellion.io") {
    let site = { list: [], t: 0 };
    try { site = { list: JSON.parse(page.localStorage.getItem("skip") || "[]"), t: Number(page.localStorage.getItem("skip_t") || 0) }; } catch {}
    const mine = GM_getValue("skip_t", 0);
    const give = () => page.postMessage({ minellionSkipFrom: GM_getValue("skip", []), t: mine }, location.origin);
    if (mine > site.t) page.addEventListener("load", give);
    else if (site.t > mine) keep(site.list, site.t);
    page.addEventListener("message", (e) => { if (e.origin === location.origin && Array.isArray(e.data?.minellionSkip) && e.data.t) keep(e.data.minellionSkip, e.data.t); });
    return;
  }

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

  // The game gives every player a mark that stays the same when they change their name. The marks of
  // the players in your ranked rooms are kept in this browser with the name they had, so someone
  // you skip is still found under a new one. Never sent anywhere.
  const MARKS = 3000;
  const given = (n) => /^player\s*\d+$/.test(n);
  function learn(me, players, marks) {
    let changed = false;
    for (const p of players) {
      const n = String(p.name || "").toLowerCase();
      if (p.id === me || !p.mk || !n || given(n) || (Object.hasOwn(marks, n) && marks[n].includes(p.mk))) continue;
      const had = Object.hasOwn(marks, n) ? marks[n] : [];
      delete marks[n];
      marks[n] = [...had, p.mk].slice(-5);
      changed = true;
    }
    for (const n of Object.keys(marks).slice(0, -MARKS)) delete marks[n];
    return changed;
  }
  // who changed their name, from the site, old name to the one now
  async function renames() {
    if (Date.now() - GM_getValue("renames_t", 0) < 3600_000) return;
    GM_setValue("renames_t", Date.now());
    GM_xmlhttpRequest({
      method: "GET",
      url: SITE + "/api/names",
      timeout: 15000,
      onload: (r) => {
        try {
          const v = JSON.parse(r.responseText);
          if (r.status === 200 && Array.isArray(v.names)) GM_setValue("renames", v.names);
        } catch {}
      },
    });
  }
  renames();
  // the names on your list with the ones those players have now
  const withNew = (list, names) => new Set([...list, ...names.filter(([old]) => list.has(old)).map(([, now]) => now)]);
  const skips = (list, marks) => {
    const mks = new Set([...list].flatMap((n) => (Object.hasOwn(marks, n) ? marks[n] : [])));
    return (p) => list.has(String(p.name || "").toLowerCase()) || (!!p.mk && mks.has(p.mk));
  };

  // Skip in queue: in a ranked room before the game starts, someone on your list means leaving and
  // queueing again. It presses the game's own button for that, the one it shows after a ranked
  // game. Leaving before the start costs no rating.
  const started = new Set(), left = new Set();
  function check(me, st) {
    if (!st || st.ranked !== true || !st.code) return;
    const marks = GM_getValue("marks", {});
    if (learn(me, st.players || [], marks)) GM_setValue("marks", marks);
    if (["round", "boom", "over"].includes(st.phase)) return void started.add(st.code);
    renames();
    const list = withNew(new Set(GM_getValue("skip", [])), GM_getValue("renames", []));
    if (started.has(st.code) || left.has(st.code) || !list.size) return;
    const skip = skips(list, marks);
    const who = (st.players || []).find((p) => p.id !== me && skip(p));
    if (!who) return;
    left.add(st.code);
    console.info(TAG, `${who.name} is on your skip list, leaving before the game starts`);
    setTimeout(() => page.document.getElementById("againBtn")?.click(), 400 + Math.random() * 600);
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
          if (q.get("code") && q.get("id") && q.get("key")) {
            sendSeat({ code: q.get("code"), id: q.get("id"), key: q.get("key") });
            this.addEventListener("message", (e) => {
              try {
                const v = JSON.parse(e.data);
                if (v?.state) check(q.get("id"), { ...v.state, code: v.state.code ?? q.get("code") });
              } catch {}
            });
          }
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
