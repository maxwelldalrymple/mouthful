// The play log, and every number worked out from it. Nothing is stored except the log itself.
// a = answer {t,w,g,y,l,ok,ms,h,x,c}   s = finished game {t,g,l,n,ok,ms,score,x,q,p}   e = answer the player overruled   o = progress from the first version
// g game, y question type, l level, h hints, x XP, c combo, q quit early, p practice
const DAY = 864e5, GAP = [0, 1, 3, 7, 14, 30]; // days until a word comes back, by how well it is known
const dayFmt = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" });
const dayOf = t => dayFmt.format(t);
const dayNum = key => Math.round(Date.parse(key + "T00:00:00Z") / DAY);
const dayKey = num => new Date(num * DAY).toISOString().slice(0, 10);

const xpFor = level => 50 * level * (level - 1); // total XP needed to reach a level
const levelAt = xp => { let l = 1; while (xp >= xpFor(l + 1)) l++; return l; };
const RANKS = ["Novice", "Reader", "Writer", "Editor", "Scholar", "Linguist", "Lexicographer", "Master"];
const rankAt = level => RANKS[Math.min(RANKS.length - 1, Math.floor((level - 1) / 4))];
const earn = (lvl, combo, hints) => Math.round({ easy: 10, medium: 15, hard: 20, expert: 25 }[lvl] * (hints ? .5 : 1) * (1 + Math.min(combo - 1, 10) / 10));

const status = w => !w || !w.seen && !w.old ? "New" : w.box < 2 ? "Learning" : w.box < 4 ? "Known" : "Mastered";

function derive(log, now = Date.now()) {
  const s = { answers: 0, right: 0, ms: 0, xp: 0, combo: 0, words: {}, days: {}, best: {}, plays: {}, extra: {}, sessions: [], list: [], mastered: 0, perfect: 0, laps: 0, dailies: {} };
  const word = w => s.words[w] = s.words[w] || { seen: 0, right: 0, box: 0, last: 0, due: 0 };
  const top = (k, v) => { s.best[k] = Math.max(s.best[k] ?? v, v); };
  let mastered = 0;
  for (const r of [...log].sort((a, b) => a.t - b.t)) {
    if (r.k === "a") {
      const w = word(r.w), d = r.d = dayOf(r.t), day = s.days[d] = s.days[d] || { n: 0, right: 0, ms: 0, xp: 0, mastered: 0 };
      s.answers++; s.right += r.ok; s.ms += r.ms; s.xp += r.x; s.combo = Math.max(s.combo, r.c); s.list.push(r);
      const was = w.box;
      if (!r.ok) w.box = 0; else if (r.t >= w.due || !w.box) w.box = Math.min(5, w.box + 1);
      if (!r.ok || r.t >= w.due || was !== w.box) w.due = r.t + GAP[w.box] * DAY - (w.box ? DAY / 4 : 0); // a little early, so "tomorrow" works in the morning
      w.seen++; w.right += r.ok; w.last = r.t;
      mastered += (w.box >= 4) - (was >= 4); s.mastered = Math.max(s.mastered, mastered);
      day.n++; day.right += r.ok; day.ms += r.ms; day.xp += r.x; day.mastered = mastered;
    } else if (r.k === "s") {
      s.sessions.push(r);
      if (r.q || r.p) continue;
      s.plays[r.g] = (s.plays[r.g] || 0) + 1;
      top(r.g, r.score); top(r.g + "-" + r.l, r.score);
      if (r.n >= 10 && r.ok === r.n) s.perfect++;
      if (r.g === "daily") s.dailies[r.day] = r;
      if (r.laps) s.laps = Math.max(s.laps, r.laps);
    } else if (r.k === "e") (s.extra[r.w + "-" + r.kind] = s.extra[r.w + "-" + r.kind] || []).push(r.a);
    else if (r.k === "o") {
      for (const w of r.missed || []) if (!s.words[w]) word(w).old = true;
      for (const k in r.extra || {}) (s.extra[k] = s.extra[k] || []).push(...r.extra[k]);
      for (const k in r.best || {}) { const v = r.best[k] + (k.startsWith("climb") ? 1 : 0); top(k, v); top(k.split("-")[0], v); }
    }
  }
  const nums = Object.keys(s.days).map(dayNum).sort((a, b) => a - b), today = dayNum(dayOf(now));
  let run = 0, prev = null; s.streakBest = 0;
  for (const n of nums) { run = n - 1 === prev ? run + 1 : 1; prev = n; s.streakBest = Math.max(s.streakBest, run); }
  s.streak = prev !== null && today - prev <= 1 ? run : 0;
  s.today = s.days[dayOf(now)] || { n: 0, right: 0, ms: 0, xp: 0 };
  s.masteredNow = mastered;
  s.due = Object.keys(s.words).filter(w => s.words[w].due <= now).sort((a, b) => s.words[a].due - s.words[b].due);
  s.level = levelAt(s.xp); s.rank = rankAt(s.level);
  s.seenWords = Object.values(s.words).filter(w => w.seen).length;
  return s;
}

const BADGES = [
  ["First answer", "Answer your first word", s => s.answers, 1],
  ["Century", "Answer 100 words", s => s.answers, 100],
  ["One thousand", "Answer 1,000 words", s => s.answers, 1000],
  ["Ten straight", "Get 10 right in a row", s => s.combo, 10],
  ["Twenty-five straight", "Get 25 right in a row", s => s.combo, 25],
  ["Flawless", "Finish a game of 10 or more without a miss", s => s.perfect, 1],
  ["Three days", "Play 3 days in a row", s => s.streakBest, 3],
  ["Seven days", "Play 7 days in a row", s => s.streakBest, 7],
  ["Thirty days", "Play 30 days in a row", s => s.streakBest, 30],
  ["Regular", "Finish 7 Daily Challenges", s => Object.keys(s.dailies).length, 7],
  ["Krillionaire", "Reach 1 krillion in the climb", s => s.best.climb || 0, 12],
  ["Quick draw", "Get 15 right in one Blitz", s => s.best.blitz || 0, 15],
  ["Survivor", "Get 20 right in one Survival run", s => s.best.survival || 0, 20],
  ["Full lap", "Finish a lap of the Gauntlet", s => s.laps, 1],
  ["Three laps", "Finish 3 Gauntlet laps in one go", s => s.laps, 3],
  ["Explorer", "Meet 500 different words", s => s.seenWords, 500],
  ["Collector", "Master 50 words", s => s.mastered, 50],
  ["Walking dictionary", "Master 500 words", s => s.mastered, 500],
].map(([name, about, count, goal]) => ({ name, about, count, goal }));
const earned = s => BADGES.filter(b => b.count(s) >= b.goal).map(b => b.name);

/* Reading and saving the log (browser only) */
const T = {
  log: [], queue: [], saved: true, cache: null, level: "easy",
  async load() {
    const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
    this.level = get("mouthful-level") || "easy"; this.queue = get("mouthful-queue") || [];
    try { this.log = typeof SITE !== "undefined" ? await SITE.log() : (await (await fetch("log")).text()).split("\n").flatMap(l => { try { return l ? [JSON.parse(l)] : []; } catch { return []; } }); } catch { this.saved = false; }
    const have = new Set(this.log.map(r => r.id)); this.log.push(...this.queue.filter(r => !have.has(r.id)));
    const old = get("mouthful-1");
    if (old) {
      if (old.level) this.setLevel(old.level);
      if ((old.missed || []).length || Object.keys(old.best || {}).length) this.add({ k: "o", missed: old.missed, best: old.best, extra: old.extra });
      localStorage.setItem("mouthful-1-imported", JSON.stringify(old)); localStorage.removeItem("mouthful-1");
    }
    this.flush();
  },
  setLevel(l) { this.level = l; try { localStorage.setItem("mouthful-level", JSON.stringify(l)); } catch {} },
  add(r) {
    r = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), t: Date.now(), ...r };
    this.log.push(r); this.queue.push(r); this.cache = null; this.keep(); this.flush(); return r;
  },
  keep() { try { localStorage.setItem("mouthful-queue", JSON.stringify(this.queue)); } catch {} },
  async flush() { // unsent records wait in the browser until the server has them
    if (this.busy || !this.queue.length) return;
    this.busy = true; const sent = [...this.queue];
    try {
      if (typeof SITE !== "undefined") await SITE.save(sent); else {
      const r = await fetch("log", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sent.map(({ d, ...x }) => x)) });
      if (!r.ok) throw 0; }
      this.queue = this.queue.filter(x => !sent.includes(x)); this.keep(); this.saved = true;
    } catch { this.saved = false; }
    this.busy = false; if (typeof saveNotice === "function") saveNotice();
    if (this.queue.length) setTimeout(() => this.flush(), this.saved ? 0 : 5000);
  },
  get state() { const m = Math.floor(Date.now() / 6e4); if (!this.cache || this.cache.m !== m) this.cache = { m, s: derive(this.log) }; return this.cache.s; },
};
if (typeof module !== "undefined") module.exports = { derive, dayOf, dayNum, dayKey, levelAt, xpFor, earn, status, BADGES, earned, DAY };
