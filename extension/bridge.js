// Hands the seat from page.js to the background script, which sends it, and the skip list from
// storage to page.js. The marks page.js learns are kept in storage and never sent.
window.addEventListener("message", (e) => {
  if (e.source !== window || e.origin !== location.origin) return;
  const m = e.data && e.data.minellionStatsLearned;
  if (m && typeof m === "object") return void chrome.storage.local.set({ marks: m });
  const s = e.data && e.data.minellionStatsSeat;
  if (!s || typeof s.code !== "string" || typeof s.id !== "string" || typeof s.key !== "string") return;
  chrome.runtime.sendMessage({ names: true });
  chrome.runtime.sendMessage({ seat: { code: s.code, id: s.id, key: s.key } });
});
const giveSkip = () => chrome.storage.local.get("skip").then(({ skip }) => window.postMessage({ minellionStatsSkip: skip ?? [] }, location.origin));
giveSkip();
chrome.storage.local.get("marks").then(({ marks }) => window.postMessage({ minellionStatsMarks: marks ?? {} }, location.origin));
// who changed their name: the background script gets it from the site when it is over an hour old
const giveNames = () => chrome.storage.local.get("renames").then(({ renames }) => window.postMessage({ minellionStatsNames: renames ?? [] }, location.origin));
giveNames();
chrome.runtime.sendMessage({ names: true });
chrome.storage.onChanged.addListener((c) => {
  if (c.skip) giveSkip();
  if (c.renames) giveNames();
});
