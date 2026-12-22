// Runs in the game's page. When the game opens /api/party/events?code=..&id=..&key=.. (you are in
// a room), it passes those three values to bridge.js, and watches the room for players to skip.
(() => {
  const TAG = "[minellion stats]";
  let skip = new Set(), marks = {}, renames = [];
  window.addEventListener("message", (e) => {
    if (e.source === window && e.origin === location.origin && Array.isArray(e.data?.minellionStatsSkip)) skip = new Set(e.data.minellionStatsSkip.map((n) => String(n).toLowerCase()));
    // who changed their name, from the site, old name to the one now
    if (e.source === window && e.origin === location.origin && Array.isArray(e.data?.minellionStatsNames)) renames = e.data.minellionStatsNames;
    // from storage, with what this page learned before they came or another tab did not know
    const old = e.source === window && e.origin === location.origin && e.data?.minellionStatsMarks;
    if (old && typeof old === "object") {
      const all = { ...old };
      for (const [n, m] of Object.entries(marks)) all[n] = [...new Set([...(Object.hasOwn(all, n) ? all[n] : []), ...m])].slice(-5);
      marks = all;
    }
  });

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
  // the names on your list with the ones those players have now
  const withNew = (list, names) => new Set([...list, ...names.filter(([old]) => list.has(old)).map(([, now]) => now)]);
  const skips = (list, marks) => {
    const mks = new Set([...list].flatMap((n) => (Object.hasOwn(marks, n) ? marks[n] : [])));
    return (p) => list.has(String(p.name || "").toLowerCase()) || (!!p.mk && mks.has(p.mk));
  };

  // Skip in queue: in a ranked room before the game starts, someone on your list (kept in this
  // browser, from Skip in queue on merolmuspi.dev) means leaving and queueing again. It presses the
  // game's own button for that, the one it shows after a ranked game. Leaving before the start
  // costs no rating.
  const started = new Set(), left = new Set();
  function check(me, st, list) {
    if (!st || st.ranked !== true || !st.code) return;
    if (learn(me, st.players || [], marks)) window.postMessage({ minellionStatsLearned: marks }, location.origin);
    if (["round", "boom", "over"].includes(st.phase)) return void started.add(st.code);
    if (started.has(st.code) || left.has(st.code) || !list.size) return;
    const skipped = skips(list, marks);
    const who = (st.players || []).find((p) => p.id !== me && skipped(p));
    if (!who) return;
    left.add(st.code);
    console.info(TAG, `${who.name} is on your skip list, leaving before the game starts`);
    setTimeout(() => document.getElementById("againBtn")?.click(), 400 + Math.random() * 600);
  }

  const Native = window.EventSource;
  window.EventSource = class extends Native {
    constructor(url, init) {
      super(url, init);
      try {
        const u = new URL(String(url), location.href);
        const q = u.searchParams;
        if (u.origin === location.origin && u.pathname === "/api/party/events" && q.get("code") && q.get("id") && q.get("key")) {
          window.postMessage({ minellionStatsSeat: { code: q.get("code"), id: q.get("id"), key: q.get("key") } }, location.origin);
          const me = q.get("id");
          this.addEventListener("message", (e) => {
            try {
              const v = JSON.parse(e.data);
              if (v?.state) check(me, { ...v.state, code: v.state.code ?? q.get("code") }, withNew(skip, renames));
            } catch {}
          });
        }
      } catch {}
    }
  };
})();
