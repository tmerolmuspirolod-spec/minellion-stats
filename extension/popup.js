const $ = (s) => document.querySelector(s);

async function show() {
  const { paused, last } = await chrome.storage.local.get(["paused", "last"]);
  skips();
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

// the players skipped in the ranked queue, kept here and on merolmuspi.dev: whichever changed last wins
async function skips() {
  const { skip = [] } = await chrome.storage.local.get("skip");
  const el = $("#skips");
  el.textContent = "";
  if (!skip.length) {
    el.innerHTML = `<div class="none">No one.</div>`;
    return;
  }
  for (const n of skip) {
    const row = document.createElement("div");
    const name = document.createElement("span");
    name.textContent = n;
    const x = document.createElement("button");
    x.textContent = "Remove";
    x.addEventListener("click", () => setSkip(skip.filter((m) => m !== n)));
    row.append(name, x);
    el.append(row);
  }
}
async function setSkip(list) {
  await chrome.storage.local.set({ skip: [...new Set(list)], skip_t: Date.now() });
  skips();
}
$("#add").addEventListener("submit", async (e) => {
  e.preventDefault();
  const n = $("#name").value.trim().toLowerCase();
  if (!n) return;
  const { skip = [] } = await chrome.storage.local.get("skip");
  $("#name").value = "";
  setSkip([...skip, n]);
});


show();
