// On merolmuspi.dev: keeps the players you skip in the ranked queue the same here and on the site,
// where Skip in queue keeps them in this browser. Whichever changed last wins. They are never sent
// anywhere.
(async () => {
  const local = () => {
    try { return { list: JSON.parse(localStorage.getItem("skip") || "[]"), t: Number(localStorage.getItem("skip_t") || 0) }; } catch { return { list: [], t: 0 }; }
  };
  const keep = (list, t) => Array.isArray(list) && chrome.storage.local.set({ skip: list.map((n) => String(n).toLowerCase()), skip_t: t || Date.now() });
  const site = local();
  const { skip = [], skip_t = 0 } = await chrome.storage.local.get(["skip", "skip_t"]);
  // after the site's own script is listening
  const give = () => window.postMessage({ minellionSkipFrom: skip, t: skip_t }, location.origin);
  if (skip_t > site.t) document.readyState === "complete" ? give() : window.addEventListener("load", give);
  else if (site.t > skip_t) keep(site.list, site.t);
  window.addEventListener("message", (e) => {
    if (e.source === window && e.origin === location.origin && Array.isArray(e.data?.minellionSkip) && e.data.t) keep(e.data.minellionSkip, e.data.t);
  });
})();
