// Runs in the game's page. When the game opens /api/party/events?code=..&id=..&key=.. (you are in
// a room), it passes those three values to bridge.js.
(() => {
  const Native = window.EventSource;
  window.EventSource = class extends Native {
    constructor(url, init) {
      super(url, init);
      try {
        const u = new URL(String(url), location.href);
        const q = u.searchParams;
        if (u.origin === location.origin && u.pathname === "/api/party/events" && q.get("code") && q.get("id") && q.get("key")) {
          window.postMessage({ minellionStatsSeat: { code: q.get("code"), id: q.get("id"), key: q.get("key") } }, location.origin);
        }
      } catch {}
    }
  };
})();
