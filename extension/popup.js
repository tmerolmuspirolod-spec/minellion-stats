const $ = (s) => document.querySelector(s);

async function show() {
  const { paused, last, skip } = await chrome.storage.local.get(["paused", "last", "skip"]);
  $("#skip").textContent = skip?.length ? `Skips ${skip.length} ${skip.length === 1 ? "player" : "players"} in ranked.` : "";
  $("#pause").textContent = paused ? "Resume" : "Pause";
  $("#pause").classList.toggle("on", !!paused);
  const el = $("#last");
  if (paused) {
    el.textContent = "Paused, games are not sent.";
    el.className = "bad";
  } else if (last) {
    const min = Math.round((Date.now() - last.t) / 60000);
    el.textContent = `${last.text} (${min < 1 ? "just now" : `${min} min ago`})`;
    el.className = last.ok ? "ok" : "bad";
  }
}

$("#pause").addEventListener("click", async () => {
  const { paused } = await chrome.storage.local.get("paused");
  await chrome.storage.local.set({ paused: !paused });
  show();
});

$("#settings").addEventListener("click", async () => {
  $("#settings").textContent = "...";
  const r = await chrome.runtime.sendMessage({ login: true });
  if (r && r.error) {
    $("#last").textContent = r.error;
    $("#last").className = "bad";
  }
  $("#settings").textContent = "Settings";
});

show();
