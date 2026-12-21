// On merolmuspi.dev: copies the players you skip in the ranked queue from the site, where Skip in
// queue keeps them in this browser, to the extension's storage. They are never sent anywhere.
const keep = (list) => Array.isArray(list) && chrome.storage.local.set({ skip: list.map((n) => String(n).toLowerCase()) });
try { keep(JSON.parse(localStorage.getItem("skip") || "[]")); } catch {}
window.addEventListener("message", (e) => {
  if (e.source === window && e.origin === location.origin && e.data) keep(e.data.minellionSkip);
});
