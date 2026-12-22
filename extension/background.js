// What this extension sends:
//   POST /api/pair once, to get a random token for this browser.
//   POST /api/seat {code, id, key} when you join a game. code is the room, id and key are your
//     seat in it, the same three values the game puts in its own stream address. With them the
//     site opens a read only copy of that stream.
//   POST /api/login when you press Settings, for a one time sign in link.
//   GET /api/names at most once an hour: who changed their name, the same list for everyone.

const SITE = "https://merolmuspi.dev";

async function post(path, body, token) {
  const r = await fetch(SITE + path, {
    method: "POST",
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body ?? {}),
  });
  const v = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(v.error || `HTTP ${r.status}`), { status: r.status });
  return v;
}

async function token() {
  let { token: t } = await chrome.storage.local.get("token");
  if (!t) {
    t = (await post("/api/pair")).token;
    await chrome.storage.local.set({ token: t });
  }
  return t;
}

// with the token, and once more with a new one if the site no longer knows it
async function call(path, body) {
  try {
    return await post(path, body, await token());
  } catch (e) {
    if (e.status !== 401) throw e;
    await chrome.storage.local.remove("token");
    return post(path, body, await token());
  }
}

async function status(text, ok) {
  await chrome.storage.local.set({ last: { text, ok, t: Date.now() } });
}

const sent = new Set();
async function sendSeat(seat) {
  const { paused } = await chrome.storage.local.get("paused");
  const k = `${seat.code}/${seat.id}/${seat.key}`;
  if (paused || sent.has(k)) return;
  sent.add(k);
  for (let i = 0; i < 3; i++) {
    try {
      const r = await call("/api/seat", seat);
      await status(`Room ${seat.code}: ${r.status}`, true);
      return;
    } catch (e) {
      await status(`Room ${seat.code}: ${e.message}`, false);
      if (e.status === 400 || e.status === 429) return;
      await new Promise((r) => setTimeout(r, 5000 * (i + 1)));
    }
  }
}

async function names() {
  const { renames_t = 0 } = await chrome.storage.local.get("renames_t");
  if (Date.now() - renames_t < 3600_000) return;
  await chrome.storage.local.set({ renames_t: Date.now() });
  const v = await fetch(SITE + "/api/names").then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (Array.isArray(v?.names)) await chrome.storage.local.set({ renames: v.names });
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg.names) {
    names();
    return;
  }
  if (msg.seat && sender.url && new URL(sender.url).origin === "https://minellion.io") {
    sendSeat(msg.seat);
    return;
  }
  if (msg.login) {
    call("/api/login").then(
      ({ url }) => {
        chrome.tabs.create({ url });
        reply({ ok: true });
      },
      (e) => reply({ error: e.message }),
    );
    return true;
  }
});
