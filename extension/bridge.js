// Hands the seat from page.js to the background script, which sends it.
window.addEventListener("message", (e) => {
  if (e.source !== window || e.origin !== location.origin) return;
  const s = e.data && e.data.minellionStatsSeat;
  if (!s || typeof s.code !== "string" || typeof s.id !== "string" || typeof s.key !== "string") return;
  chrome.runtime.sendMessage({ seat: { code: s.code, id: s.id, key: s.key } });
});
