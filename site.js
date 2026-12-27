// Stands in for server.py on github.io: reads the dictionary from words/ and keeps the player's history in their own browser (IndexedDB). Nothing is sent anywhere.
const SITE = (() => {
  const file = async (url, tries = 2) => {
    try { const r = await fetch(url); if (!r.ok) throw new Error(url + " " + r.status); return new Response(r.body.pipeThrough(new DecompressionStream("gzip"))); }
    catch (e) { if (tries) return file(url, tries - 1); throw e; }
  };
  const once = {}, keep = (k, f) => once[k] ||= f().catch(e => { delete once[k]; throw e; });
  const meta = () => keep("meta", async () => { const r = await fetch("words/meta.json"); if (!r.ok) throw new Error("meta"); return r.json(); });
  const pack = async url => (await file(url)).json(), chunk = n => keep("all" + n, () => pack(`words/all/${n}.bin`));
  const index = () => keep("index", async () => (await (await file("words/index.bin")).text()).split("\n"));
  const rowsAt = async places => { const { chunk: size } = await meta(), need = [...new Set(places.map(i => Math.floor(i / size)))], got = {}; for (let i = 0; i < need.length; i += 12) await Promise.all(need.slice(i, i + 12).map(async n => { got[n] = await chunk(n); })); return places.map(i => got[Math.floor(i / size)][i % size]); };
  const seeded = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  async function hand(seed) { // the same seed deals the same hand to everyone, without offensive words
    const m = await meta(), roll = seed ? seeded(seed * 104729) : Math.random, any = n => Math.floor(roll() * n), names = ["easy", "medium", "hard", "expert"];
    const picks = names.map((_, l) => [`m${l}-${any(m.m[l])}`, `x${l}-${any(m.x[l])}`]);
    const hands = await Promise.all(picks.map(async p => { const seen = new Set(), all = (await Promise.all(p.map(f => pack(`words/deal/${f}.bin`)))).flat(); return all.filter(w => !seen.has(w.word) && seen.add(w.word) && !(seed && w.off)).sort((a, b) => a.word < b.word ? -1 : 1); }));
    return Object.fromEntries(names.map((n, l) => [n, hands[l]]));
  }
  async function search(q, level, n) { // words that start with the search come first
    const list = await index(), l = ["easy", "medium", "hard", "expert"].indexOf(level), first = [], rest = [];
    for (let i = 0; i < list.length; i++) { if (l >= 0 && +list[i][0] !== l) continue; const at = q ? list[i].slice(1).toLowerCase().indexOf(q) : 0; if (at === 0) first.push(i); else if (at > 0) rest.push(i); }
    const places = first.concat(rest); return { total: places.length, rows: await rowsAt(places.slice(0, n)) };
  }
  async function lookup(names) { const want = new Set(names), places = []; (await index()).forEach((w, i) => { if (want.has(w.slice(1))) places.push(i); }); return rowsAt(places); }

  // The player's own records: log = every answer, met = the words they have met
  const db = new Promise((yes, no) => { const r = indexedDB.open("mouthful", 1); r.onupgradeneeded = () => { r.result.createObjectStore("log", { keyPath: "id" }); r.result.createObjectStore("met", { keyPath: "word" }); }; r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); });
  db.catch(() => {});
  const all = async name => { const d = await db; return new Promise((yes, no) => { const r = d.transaction(name).objectStore(name).getAll(); r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); }); };
  async function save(rows) {
    const d = await db;
    return new Promise((yes, no) => { const t = d.transaction(["log", "met"], "readwrite"); rows.forEach(r => { t.objectStore("log").put(r); if (r.k === "a" && WORD[r.w]) t.objectStore("met").put(WORD[r.w]); }); t.oncomplete = yes; t.onerror = t.onabort = () => no(t.error); });
  }
  return {
    offline: "Can't load the words. Check your connection and try again.", unsaved: "Not saving: this browser is blocking storage. Progress will be lost when you close the page.",
    log: async () => { learn(await all("met")); return (await all("log")).sort((a, b) => a.t - b.t); }, save,
    ask: (url, body) => { const u = new URL(url, location.href), q = u.searchParams; return url === "meta" ? meta() : url === "lookup" ? lookup(body) : url.startsWith("hand") ? hand(+q.get("seed")) : search((q.get("q") || "").toLowerCase(), q.get("level"), +q.get("n") || 100); },
  };
})();
