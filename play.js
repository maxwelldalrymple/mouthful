// Every game is a run of questions. QUESTIONS says how one is asked, GAMES says which ones come and when the run ends.
const app = document.getElementById("app"), bar = document.getElementById("bar");
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const $ = (s, root = document) => root.querySelector(s), $$ = (s, root = document) => [...root.querySelectorAll(s)];
const on = (s, fn) => { const e = $(s); if (e) e.onclick = fn; };
const cap = s => s[0].toUpperCase() + s.slice(1), LEVELS = ["easy", "medium", "hard", "expert"];

// The dictionary lives on the server. Each game is dealt a hand of a few hundred words per level; WORD also keeps every word met so far.
let WORDS = {}, ALL = [], TOTAL = { all: 0 };
const WORD = {};
const HOST = typeof SITE === "undefined" ? null : SITE; // set only on github.io, where site.js stands in for the server
const ask = async (url, body) => { if (HOST) return HOST.ask(url, body); const r = await fetch(url, body && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); if (!r.ok) throw new Error(url); return r.json(); };
const NO_WORDS = HOST?.offline || "Can't reach the dictionary. Is the game still running in Terminal?";
const learn = list => { list.forEach(w => { WORD[w.word] = w; }); return list; };
async function lookup(names) { const need = [...new Set(names)].filter(n => !WORD[n]); for (let i = 0; i < need.length; i += 2000) learn(await ask("lookup", need.slice(i, i + 2000))); }
async function deal(seed) { WORDS = await ask("hand" + (seed ? `?seed=${seed}` : "")); ALL = learn(LEVELS.flatMap(l => WORDS[l])); }

let rand = Math.random; // the Daily Challenge swaps this for the day's own dice
const dice = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const related = (a, b) => a.def === b.def || a.syn.includes(b.word) || b.syn.includes(a.word) || a.syn.some(x => b.syn.includes(x));
const alsoLinked = (w, kind) => (T.state.extra[w.word + "-" + kind] || []).concat(w.also && kind === "syn" ? w.also : [], ALL.filter(x => x !== w && (x[kind].includes(w.word) || kind === "syn" && x.def === w.def)).map(x => x.word)); // answers you overruled, and words that list this one back or share its meaning
const canSay = "speechSynthesis" in window;
function say(w) { if (!canSay) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(w.word); u.lang = "en-US"; u.rate = .85; speechSynthesis.speak(u); }
document.addEventListener("keydown", e => { if (e.repeat && e.key === "Enter") e.preventDefault(); }, true); // holding Enter must not skip past an answer
const hush = () => canSay && speechSynthesis.cancel();
const usable = (type, w) => type === "syn" || type === "odd" ? w.syn.length > 2 : type === "ant" ? w.ant.length > 1 : type === "spell" ? !!w.say : type === "use" ? !w.off : type === "explain" && w.lvl === "expert" ? needed(w.def) > 0 && needed(w.def) < 9 : type === "explain" && w.lvl === "easy" ? !w.leak : ["name", "scramble", "pick", "match"].includes(type) ? !w.leak : true;

const PRIZES = ["10", "100", "1,000", "10,000", "100,000", "1 million", "10 million", "1 billion", "1 trillion", "1 quadrillion", "1 quintillion", "1 krillion"];
const prize = n => n < 1 ? "0" : PRIZES[n - 1]; // n = steps climbed
const LAP = ["explain", "name", "spell", "syn", "scramble", "listen", "odd", "ant", "match", "pick", "use"].filter(t => t !== "listen" || canSay);
const DAILY = ["name", "pick", "spell", "syn", "scramble", "odd", "name", "ant", "spell", "scramble"];
const of = n => v => `${v} of ${n}`, right = v => `${v} right`;
const GAMES = {
  daily: { name: "Daily Challenge", about: "Ten questions, the same all day. One finish per day.", best: of(10), steps: 10 },
  gauntlet: { name: "The Gauntlet", about: "Every game back to back, one lap at a time. Each lap gets harder.", best: right, levels: true, steps: LAP.length },
  climb: { name: "Climb to a Krillion", about: "Synonyms and antonyms, twelve steps up. One wrong answer ends it.", best: prize, levels: true },
  blitz: { name: "Blitz", about: "Sixty seconds. Pick the right meaning. A miss costs three seconds.", best: right, levels: true, secs: 60 },
  survival: { name: "Survival", about: "Three lives, and the words keep getting harder.", best: right, lives: 3 },
  match: { name: "Match-up", about: "Pair five words with their meanings, three boards in a row.", best: of(15), levels: true, steps: 3 },
  review: { name: "Smart Review", about: "Words come back just before you'd forget them.", best: right },
  explain: { name: "Explain it", about: "See a word, say what it means.", byLevel: { easy: "Pick the right meaning out of three.", medium: "Type the meaning in your own words.", hard: "Type the meaning in your own words.", expert: "Match the exact definition. Three tries." }, best: of(10), levels: true, steps: 10 },
  name: { name: "Name it", about: "Read a meaning, type the word.", best: of(10), levels: true, steps: 10 },
  spell: { name: "Spell it", about: "Read how it sounds, type the word.", best: of(10), levels: true, steps: 10 },
  use: { name: "Use it", about: "Write a sentence with the word.", best: of(10), levels: true, steps: 10 },
  scramble: { name: "Scramble", about: "Put the letters back in order.", best: of(10), levels: true, steps: 10 },
  listen: { name: "Listen and type", about: "Hear a word, spell it.", best: of(10), levels: true, steps: 10 },
  odd: { name: "Odd one out", about: "Three words agree. Find the one that doesn't.", best: of(10), levels: true, steps: 10 },
};
const TYPE_NAMES = { explain: "Explain it", name: "Name it", spell: "Spell it", use: "Use it", scramble: "Scramble", listen: "Listen and type", odd: "Odd one out", syn: "Synonym", ant: "Antonym", pick: "Quick pick", match: "Match-up" };

/* Running a game */
let S = null;
function draw(level, ok = () => true, n = 1) { // words you haven't seen for longest come first
  const seen = T.state.words, last = w => rand === Math.random ? seen[w.word]?.last || 0 : 0;
  let pool = WORDS[level].filter(w => ok(w) && !S.used.has(w.word));
  if (pool.length < n) { WORDS[level].forEach(w => S.used.delete(w.word)); pool = WORDS[level].filter(ok); }
  const front = shuffle(pool).sort((a, b) => last(a) - last(b)).slice(0, Math.max(n, 6)), out = shuffle(front).slice(0, n);
  out.forEach(w => S.used.add(w.word)); return out;
}
let dealing = false;
async function start(game, opts = {}) {
  if (dealing) return; dealing = true;
  try { await deal(game === "daily" ? dayNum(dayOf(Date.now())) : 0); if (game === "review") await lookup(T.state.due.slice(0, 40)); }
  catch { stop(); render(); const e = $("#unsaved"); e.textContent = NO_WORDS; e.hidden = false; return; }
  finally { dealing = false; }
  begin(game, opts);
}
function begin(game, opts) {
  const cfg = GAMES[game], s = T.state;
  stop();
  S = { game, cfg, level: cfg.levels ? T.level : "mixed", i: 0, steps: cfg.steps, right: 0, total: 0, combo: 0, top: 0, xp: 0, ms: 0, missed: [], used: new Set(), lap: 1, lives: cfg.lives, practice: !!opts.words, queue: null, before: { level: s.level, xp: s.xp, badges: earned(s), best: s.best[cfg.levels ? game + "-" + T.level : game] } };
  document.body.classList.add("playing"); scrollTo(0, 0);
  if (game === "daily") {
    S.day = dayOf(Date.now()); rand = dice(dayNum(S.day) * 7919);
    const lv = ["easy", "easy", "easy", "medium", "medium", "medium", "medium", "hard", "hard", "hard"];
    S.queue = DAILY.map((type, i) => ({ type, w: draw(lv[i], w => usable(type, w))[0], seed: dayNum(S.day) * 100 + i })); rand = Math.random;
  }
  if (game === "review") S.queue = (opts.words || s.due.map(w => WORD[w]).filter(Boolean).slice(0, 15)).map((w, i) => ({ type: ["pick", "name", "explain", "scramble", "spell", "use"][s.words[w.word]?.box || i % 2], w }));
  else if (opts.words) S.queue = opts.words.map(w => ({ type: game, w }));
  if (S.queue) S.steps = S.queue.length;
  if (S.queue && !S.queue.length) return leave();
  if (game === "climb") return climbStart();
  if (cfg.secs) { S.ends = Date.now() + cfg.secs * 1000; S.timer = setInterval(() => { if (Date.now() >= S.ends) finish(); else clock(); }, 200); }
  next();
}
function stop() { if (S?.timer) clearInterval(S.timer); clearTimeout(S?.wait); hush(); rand = Math.random; document.onkeydown = null; S = null; document.body.classList.remove("playing"); }
function leave() { if (S && S.total) record(true); stop(); go(); }

function next() {
  const { game } = S;
  if (S.steps && S.i >= S.steps) return game === "gauntlet" ? lapDone() : finish();
  let item = S.queue?.[S.i];
  if (!item) {
    const type = game === "gauntlet" ? LAP[S.i] : game === "blitz" ? "pick" : game === "survival" ? shuffle(["pick", "name", "scramble", "odd", "spell", "syn"])[0] : game;
    const level = game === "survival" ? LEVELS[S.total < 5 ? 0 : S.total < 12 ? 1 : S.total < 20 ? 2 : 3] : LEVELS[Math.min(3, LEVELS.indexOf(T.level) + (game === "gauntlet" ? S.lap - 1 : 0))];
    if (type === "match") { const ws = []; for (const w of draw(level, w => usable("match", w), 30)) if (ws.length < 5 && !ws.some(x => related(x, w))) ws.push(w); WORDS[level].forEach(w => S.used.delete(w.word)); (S.boards = S.boards || []).push(...ws.map(w => w.word)); S.boards.forEach(w => S.used.add(w)); item = { type, ws }; }
    else item = { type, w: draw(level, w => usable(type, w))[0] };
  }
  S.type = item.type; S.hints = 0; S.i++;
  if (item.seed) rand = dice(item.seed);
  hud(); QUESTIONS[item.type](item.w || item.ws); rand = Math.random;
  S.at = Date.now();
}
const spent = () => Math.min(Date.now() - S.at, 120000);
function answer(w, type, ok, ms) { // every answer in every game ends up here
  S.total++; S.ms += ms; S.combo = ok ? S.combo + 1 : 0; S.top = Math.max(S.top, S.combo);
  const x = ok ? earn(w.lvl, S.combo, S.hints) : 0; S.xp += x;
  if (ok) S.right++; else S.missed.push(w);
  T.add({ k: "a", w: w.word, g: S.game, y: type, l: w.lvl, ok: +ok, ms: Math.round(ms), h: S.hints, x, c: S.combo });
  return x;
}
function record(quit) {
  const score = S.game === "climb" ? S.score : S.right;
  T.add({ k: "s", g: S.game, l: S.level, n: S.total, ok: S.right, ms: Math.round(S.ms), score, x: S.xp, ...(quit && { q: 1 }), ...(S.practice && { p: 1 }), ...(S.day && { day: S.day }), ...(S.game === "gauntlet" && { laps: S.lapsDone || 0 }) });
}

/* Heads-up display */
function hud() {
  const { cfg, lives } = S, done = S.steps ? (S.i - 1) / S.steps : null;
  bar.innerHTML = `<div class="hud"><button class="ghost" id="quit" aria-label="Leave the game">${ICONS.back}</button>
    <div class="hud-title"><b>${cfg.name}</b><span>${S.game === "gauntlet" ? `Lap ${S.lap}, ` : ""}${S.game === "climb" ? cap(S.level) : S.steps ? `${S.i} of ${S.steps}` : TYPE_NAMES[S.type]}</span></div>
    ${done === null ? "<i></i>" : `<div class="track"><i style="width:${done * 100}%"></i></div>`}
    ${cfg.secs ? `<strong id="clock"></strong>` : ""}
    ${lives !== undefined ? `<span class="lives" role="img" aria-label="${lives} lives left">${[0, 1, 2].map(i => `<i class="${i < lives ? "on" : ""}"></i>`).join("")}</span>` : ""}
    <span class="stat"><b>${S.right}</b> right</span><span class="stat ${S.combo > 2 ? "hot" : ""}"><b>${S.combo}</b> combo</span><span class="stat"><b>${S.xp}</b> XP</span></div>`;
  on("#quit", leave); if (cfg.secs) clock();
}
function clock() { const e = $("#clock"), s = Math.max(0, Math.ceil((S.ends - Date.now()) / 1000)); if (e) { e.textContent = s; e.className = s <= 10 ? "low" : ""; } }

/* Asking */
const soundLine = w => [w.say, w.pos, w.off && "offensive"].filter(Boolean).map(esc).join(", ");
const wordHead = w => `<p class="word">${esc(w.word)}</p><p class="soft">${soundLine(w)}</p>`;
function typed(w, { ask, head, long, grade, hints, hear }) {
  app.innerHTML = `<div class="stage"><p class="ask">${ask}</p>${head}
    <form>${long ? `<textarea id="in" rows="2" aria-label="${ask}"></textarea>` : `<input id="in" aria-label="${ask}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">`}
    <div class="row"><button class="btn main">Check</button>${hear ? `<button type="button" class="btn" id="say">${ICONS.sound}Hear it</button>` : ""}${hints.length ? `<button type="button" class="btn" id="hint">Hint</button>` : ""}<button type="button" class="btn" id="skip">I don't know</button></div></form>
    <p class="blanks" hidden></p><p class="note" aria-live="polite"></p></div>`;
  const input = $("#in"), note = t => { $(".note").textContent = t; }; input.focus({ preventScroll: true });
  const check = () => { const r = grade(input.value); if (r.r === "retry") { note(r.msg); if (r.parts) { const b = $(".blanks"); b.hidden = false; b.innerHTML = r.parts.map(p => p.need ? p.hit ? `<b>${esc(p.t)}</b>` : `<i aria-label="missing word">${"\u00a0".repeat(p.t.length * 2)}</i>` : esc(p.t)).join(""); input.value = ""; } input.focus(); } else reveal(w, r, input.value); };
  $("form").onsubmit = e => { e.preventDefault(); check(); };
  input.onkeydown = e => { if (long && e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!e.repeat) check(); } };
  on("#say", () => { say(w); input.focus(); });
  on("#skip", () => reveal(w, { r: "wrong", msg: "Here it is for next time." }, ""));
  on("#hint", () => { note(hints[S.hints++]); if (S.hints >= hints.length) $("#hint").disabled = true; input.focus(); });
  return input;
}
function choice(w, { ask, head, options }) {
  app.innerHTML = `<div class="stage"><p class="ask">${ask}</p>${head}<div class="options">${options.map((o, i) => `<button class="option" data-i="${i}"><kbd>${i + 1}</kbd><span>${esc(o.t)}</span></button>`).join("")}</div><p class="note" aria-live="polite"></p></div>`;
  const pick = i => {
    if (S.locked || !options[i]) return; const o = options[i], fast = S.cfg.secs, ms = spent();
    if (!fast) return reveal(w, { r: o.ok ? "right" : "wrong", msg: o.ok ? "Correct." : `The answer was "${options.find(x => x.ok).t}".` }, o.t);
    S.locked = true; document.onkeydown = null;
    answer(w, "pick", o.ok, ms); if (!o.ok) S.ends -= 3000;
    $$(".option").forEach((b, j) => { b.disabled = true; if (options[j].ok) b.classList.add("yes"); else if (j === i) b.classList.add("no"); });
    hud(); const mine = S; S.wait = setTimeout(() => { if (S === mine) { S.locked = false; next(); } }, o.ok ? 250 : 1100);
  };
  $$(".option").forEach(b => b.onclick = () => pick(+b.dataset.i));
  document.onkeydown = e => { if (/^[1-4]$/.test(e.key) && !e.repeat && !e.metaKey && !e.ctrlKey) { document.onkeydown = null; pick(+e.key - 1); } };
}
const start2 = w => `It starts with "${w.word.slice(0, 2)}".`, means = w => `It means: ${w.def}.`;
const letters = w => { let a; do a = shuffle([...w.word]); while (a.join("") === w.word); return a; };
const link = kind => w => typed(w, { ask: `Type ${kind === "syn" ? "a <b>synonym</b>" : "an <b>antonym</b>"} of`, head: wordHead(w) + `<p class="soft">${kind === "syn" ? "Same meaning" : "Opposite meaning"}</p>`,
  grade: a => { const r = gradeLink(w, kind, a, alsoLinked(w, kind)); return r.r === "wrong" && r.msg.includes("list") ? { ...r, kind } : r; }, hints: [`One answer starts with "${w[kind][0].slice(0, 2)}" and has ${w[kind][0].length} letters.`] });
const pickMeaning = (w, ask, others) => choice(w, { ask, head: wordHead(w), options: shuffle([{ t: cap(w.def), ok: true }, ...shuffle(ALL.filter(x => x !== w && x.pos === w.pos && !related(x, w))).slice(0, others).map(x => ({ t: cap(x.def) }))]) });
function exact(w) { // three tries to rebuild the real meaning; matched words stay filled in
  let tries = 3, had = [];
  const starts = [...new Set(pieces(w.def).filter(p => p.need).map(p => p.n[0]))].join(", ");
  typed(w, { ask: "Match the exact definition", head: wordHead(w), long: true, hear: canSay, hints: (w.ex ? ["Seen in the wild: " + w.ex] : []).concat(w.syn.length ? `One synonym is ${w.syn[0]}.` : [], `The words you need start with: ${starts}.`),
    grade: a => {
      if (!norm(a)) return { r: "retry", msg: "Type the definition as closely as you can." };
      const r = gradeExact(w, a, had); had = r.had; tries--;
      return r.r === "right" ? r : tries ? { ...r, msg: `${r.msg} ${tries} ${tries === 1 ? "try" : "tries"} left. Fill in the rest.` } : { r: "wrong", msg: r.msg };
    } });
}
const QUESTIONS = {
  explain: w => w.lvl === "easy" ? pickMeaning(w, "What does it mean?", 2) : w.lvl === "expert" ? exact(w) : typed(w, { ask: "What does it mean?", head: wordHead(w), long: true, hear: canSay, grade: a => gradeExplain(w, a), hints: (w.ex ? ["Seen in the wild: " + w.ex] : []).concat(w.syn.length ? `One synonym is ${w.syn[0]}.` : []) }),
  name: w => typed(w, { ask: "Which word is this?", head: `<p class="meaning">${esc(cap(w.def))}</p><p class="soft">${w.pos}, ${w.word.length} letters</p>`, grade: a => gradeWord({ ...w, syn: w.syn.concat(alsoLinked(w, "syn")) }, a), hints: (w.ex ? [w.ex.replace(new RegExp("\\b" + w.word + "\\w*", "gi"), "_____")] : []).concat(start2(w)) }),
  spell: w => typed(w, { ask: "Spell the word that sounds like this", head: `<p class="word">${esc(w.say)}</p><p class="soft">${w.pos}</p>`, hear: canSay, grade: a => gradeWord(w, a, true), hints: [means(w), start2(w)] }),
  use: w => typed(w, { ask: "Use it in a sentence", head: wordHead(w), long: true, hear: canSay, grade: a => gradeSentence(w, a), hints: [means(w)] }),
  listen: w => { typed(w, { ask: "Listen, then type the word", head: `<button class="speaker" id="big" aria-label="Play the word">${ICONS.sound}</button>`, grade: a => gradeWord(w, a, true), hints: [means(w), start2(w)] }); on("#big", () => { say(w); $("#in").focus(); }); say(w); },
  scramble: w => {
    const ls = letters(w), input = typed(w, { ask: "Unscramble the word", head: `<div class="tiles">${ls.map((l, i) => `<button class="tile" data-i="${i}" aria-label="Letter ${l}">${l}</button>`).join("")}</div><p class="meaning small">${esc(cap(w.def))}</p>`, grade: a => gradeWord(w, a, true), hints: [start2(w)] });
    const dim = () => { const left = [...norm(input.value)]; $$(".tile").forEach(b => { const j = left.indexOf(b.textContent); b.disabled = j >= 0; if (j >= 0) left.splice(j, 1); }); };
    input.oninput = dim; $$(".tile").forEach(b => b.onclick = () => { input.value += b.textContent; dim(); input.focus(); });
  },
  syn: link("syn"), ant: link("ant"),
  odd: w => {
    const three = shuffle(w.syn).slice(0, 3), other = shuffle(ALL.filter(x => x !== w && x.pos === w.pos && !related(x, w)))[0], odd = w.ant.length ? shuffle(w.ant)[0] : other.word;
    choice(w, { ask: "Three of these mean the same", head: `<p class="meaning">Which one doesn't belong?</p>`, options: shuffle([...three.map(t => ({ t })), { t: odd, ok: true }]) });
  },
  pick: w => pickMeaning(w, "Pick the meaning", 3),
  match: ws => {
    const left = shuffle(ws), defs = shuffle(ws), missed = new Set(), done = new Set(); let one = null, two = null;
    app.innerHTML = `<div class="stage wide"><p class="ask">Match each word with its meaning</p><div class="board"><div>${left.map(w => `<button class="pair" data-w="${w.word}">${w.word}</button>`).join("")}</div><div>${defs.map(w => `<button class="pair def" data-d="${w.word}">${esc(cap(w.def))}</button>`).join("")}</div></div><p class="note" aria-live="polite"></p></div>`;
    const mark = () => $$(".pair").forEach(b => { b.setAttribute("aria-pressed", b === one || b === two); });
    $$(".pair").forEach(b => b.onclick = () => {
      if (b.dataset.w) one = one === b ? null : b; else two = two === b ? null : b;
      mark(); if (!one || !two) return;
      const a = one.dataset.w, d = two.dataset.d;
      if (a === d) { [one, two].forEach(x => { x.disabled = true; x.classList.add("yes"); }); done.add(a); $(".note").textContent = ""; }
      else { missed.add(a); [one, two].forEach(x => { x.classList.remove("no"); void x.offsetWidth; x.classList.add("no"); }); $(".note").textContent = `${cap(a)} isn't "${WORD[d].def}".`; }
      one = two = null; mark();
      if (done.size < ws.length) return;
      const ms = spent() / ws.length, xp = ws.reduce((x, w) => x + answer(w, "match", !missed.has(w.word), ms), 0); hud();
      $(".note").innerHTML = `<b class="${missed.size ? "" : "good"}">${missed.size ? `${5 - missed.size} of 5 first time` : "All five, first time"}</b>, +${xp} XP`;
      $(".stage").insertAdjacentHTML("beforeend", `<div class="row"><button class="btn main" id="next">Next</button></div>`); on("#next", next); $("#next").focus();
    });
  },
};

/* Showing the answer */
function wordInfo(w) {
  const line = (k, v) => v.length ? `<dt>${k}</dt><dd>${v.map(esc).join(", ")}</dd>` : "";
  return `<h2>${esc(w.word)}</h2><p class="soft">${soundLine(w)}, ${w.lvl}</p><p>${esc(cap(w.def))}.</p><dl>${line("Example", w.ex ? [w.ex] : [])}${line("Synonyms", w.syn)}${line("Antonyms", w.ant)}</dl>${w.more?.length ? `<details><summary>Other meanings</summary><ol class="senses">${w.more.map(([p, g]) => `<li><span class="soft">${esc(p)}</span> ${esc(cap(g))}</li>`).join("")}</ol></details>` : ""}`;
}
const hearButton = canSay ? `<button class="btn" id="say">${ICONS.sound}Hear it</button>` : "";
function reveal(w, r, ans) {
  const ms = spent(), type = S.type, unsure = r.r === "unsure"; document.onkeydown = null; hush();
  const settle = ok => { answer(w, type, ok, ms); if (!ok && S.lives !== undefined) S.lives--; if (S.lives === 0) finish(); else next(); };
  const worth = earn(w.lvl, S.combo + 1, S.hints), flip = type === "explain" && ["medium", "hard"].includes(w.lvl) || r.kind;
  app.innerHTML = `<div class="stage"><p class="verdict ${unsure ? "" : r.r}">${{ right: "Right", wrong: "Not this time", unsure: "You be the judge" }[r.r]}${r.r === "right" ? `<span class="gain">+${worth} XP</span>` : ""}</p><p>${esc(r.msg)}</p>
    ${ans ? `<p class="soft">Your answer: ${esc(ans)}</p>` : ""}<section class="answer">${wordInfo(w)}</section>
    <div class="row">${unsure ? `<button class="btn main" id="yes">${type === "use" ? "It fits" : "I had it"}</button><button class="btn" id="no">${type === "use" ? "It doesn't fit" : "I missed it"}</button>` : `<button class="btn main" id="next">Next</button>${flip ? `<button class="btn" id="flip">${r.r === "right" ? "Count it as missed" : "My answer should count"}</button>` : ""}`}${hearButton}</div></div>`;
  on("#say", () => say(w)); on("#yes", () => settle(true)); on("#no", () => settle(false)); on("#next", () => settle(r.r === "right"));
  on("#flip", () => { if (r.kind) T.add({ k: "e", w: w.word, kind: r.kind, a: ans.trim().toLowerCase() }); settle(r.r !== "right"); });
  $(unsure ? "#yes" : "#next").focus({ preventScroll: true });
}

/* Ending */
function lapDone() {
  S.lapsDone = S.lap; hud();
  app.innerHTML = `<div class="stage"><p class="ask">Lap ${S.lap} complete</p><h1>${S.right} of ${S.total} right</h1><p>Best combo ${S.top}. ${S.lap + LEVELS.indexOf(T.level) < 4 ? "The next lap is harder." : "The next lap stays on expert."}</p><div class="row"><button class="btn main" id="on">Start lap ${S.lap + 1}</button><button class="btn" id="end">Finish here</button></div></div>`;
  on("#on", () => { S.lap++; S.i = 0; next(); }); on("#end", finish); $("#on").focus();
}
function finish(head, extra = "") {
  if (!S) return; clearInterval(S.timer); clearTimeout(S.wait); document.onkeydown = null; hush();
  record(false);
  const g = S, s = T.state, score = g.game === "climb" ? g.score : g.right, fresh = earned(s).filter(b => !g.before.badges.includes(b));
  const best = !g.practice && score > 0 && (g.before.best === undefined || score > g.before.best);
  const from = xpFor(s.level), to = xpFor(s.level + 1), missed = [...new Set(g.missed)];
  const title = typeof head === "string" ? head : g.game === "match" || g.steps && g.game !== "gauntlet" ? `${g.right} of ${g.total}` : `${g.right} right`;
  stop(); document.body.classList.add("playing");
  bar.innerHTML = `<div class="hud"><button class="ghost" id="quit" aria-label="Back to all games">${ICONS.back}</button><div class="hud-title"><b>${g.cfg.name}</b><span>Results</span></div></div>`;
  app.innerHTML = `<div class="stage"><p class="ask">${best ? "New personal best" : g.game === "daily" ? "Daily Challenge done. A new one opens at midnight." : "Game over"}</p><h1 class="score">${title}</h1>${extra}
    <div class="tiles4"><div><b>${g.total ? Math.round(g.right / g.total * 100) : 0}%</b>accuracy</div><div><b>${g.top}</b>best combo</div><div><b>${g.total ? (g.ms / g.total / 1000).toFixed(1) : 0} s</b>per answer</div><div><b>+${g.xp}</b>XP</div></div>
    <section class="levelup"><p><b>${s.level > g.before.level ? `Level up: ${s.level}` : `Level ${s.level}`}</b><span>${s.rank}</span></p><div class="track"><i style="width:${(s.xp - from) / (to - from) * 100}%"></i></div><p class="soft">${to - s.xp} XP to level ${s.level + 1}</p></section>
    ${fresh.map(n => `<p class="unlocked">${ICONS.done}<span><b>Achievement unlocked: ${n}</b><br>${BADGES.find(b => b.name === n).about}</span></p>`).join("")}
    <div class="row">${g.game === "daily" || g.game === "review" ? `<button class="btn main" id="menu">All games</button>` : `<button class="btn main" id="more">Play again</button><button class="btn" id="menu">All games</button>`}${missed.length ? `<button class="btn" id="redo">Practise ${missed.length} missed</button>` : ""}<button class="btn" id="stats">See stats</button></div>
    ${missed.length ? `<h2 class="gap">Worth another look</h2><ul class="missed">${missed.map(w => `<li><b>${w.word}</b><span>${esc(w.def)}</span></li>`).join("")}</ul>` : ""}</div>`;
  on("#quit", () => go()); on("#menu", () => go("play")); on("#stats", () => go("stats")); on("#more", () => start(g.game));
  on("#redo", () => start("review", { words: missed })); $(".btn.main").focus({ preventScroll: true });
}

/* Climb to a Krillion */
const SAFE = [4, 8], CLIMB = { easy: ["easy", "easy", "medium"], medium: ["easy", "medium", "hard"], hard: ["medium", "hard", "hard"], expert: ["hard", "expert", "expert"] };
const kindFor = w => w.ant.length > 1 && Math.random() < .5 ? "ant" : "syn";
function climbStart() { S.up = 0; S.tools = { letter: 1, four: 1, swap: 1 }; climbNew(); }
function climbNew(note) { S.w = draw(CLIMB[S.level][Math.floor(S.up / 4)], w => usable("syn", w))[0]; S.kind = kindFor(S.w); S.hints = 0; climbStep(note); }
const rungs = up => `<ol class="rungs" aria-label="Prizes">${PRIZES.map((p, i) => `<li class="${SAFE.includes(i + 1) ? "safe " : ""}${i === up ? "now" : i < up ? "done" : ""}"${i === up ? ' aria-current="step"' : ""}>${p}</li>`).join("")}</ol>`;
function climbStep(note = "") {
  const { w, kind, up, tools } = S, label = kind === "syn" ? "synonym" : "antonym", extras = alsoLinked(w, kind);
  let tries = 2; S.type = kind; S.i = up + 1; hud();
  app.innerHTML = `<div class="climb"><div class="stage"><p class="ask">For ${PRIZES[up]}, type ${kind === "syn" ? "a" : "an"} <b>${label}</b> of</p>${wordHead(w)}<p class="soft">${kind === "syn" ? "Same meaning" : "Opposite meaning"}</p>
    <form><input id="in" aria-label="Your ${label}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"><div class="row"><button class="btn main">Lock it in</button>${up ? `<button type="button" class="btn" id="cash">Leave with ${prize(up)}</button>` : ""}</div></form>
    <p class="note" aria-live="polite">${esc(note)}</p><div class="row" id="choices"></div>
    <p class="soft gap">Lifelines, one use each</p><div class="row"><button class="btn" id="letter" ${tools.letter ? "" : "disabled"}>First letters</button><button class="btn" id="four" ${tools.four ? "" : "disabled"}>Four choices</button><button class="btn" id="swap" ${tools.swap ? "" : "disabled"}>New word</button></div></div>${rungs(up)}</div>`;
  const input = $("#in"), tell = t => { $(".note").textContent = t; }; input.focus({ preventScroll: true }); S.at = Date.now();
  const lock = a => {
    const r = gradeLink(w, kind, a, extras), ms = spent();
    if (r.r === "retry") return tell(r.msg);
    if (r.r === "right") return climbShow("Right", `"${a.trim()}" is ${kind === "syn" ? "a synonym" : "an antonym"} of ${w.word}.`, up + 1 === PRIZES.length ? "Collect 1 krillion" : `Go for ${PRIZES[up + 1]}`, () => climbUp(a, ms));
    if (r.msg.includes("list") && --tries > 0) { tell(`"${a.trim()}" isn't on my list. One more try.`); input.select(); return; }
    climbMiss(r.msg, a, ms);
  };
  $("form").onsubmit = e => { e.preventDefault(); lock(input.value); };
  on("#cash", () => { S.score = up; finish(prize(up), `<p>You left with your winnings. This was the word you walked away from:</p><section class="answer">${wordInfo(w)}</section>`); });
  on("#letter", () => { tools.letter = 0; S.hints++; $("#letter").disabled = true; tell(`One answer starts with "${w[kind][0].slice(0, 2)}" and has ${w[kind][0].length} letters.`); input.focus(); });
  on("#swap", () => { tools.swap = 0; climbShow("Skipped", "Here's what you could have typed.", "New word", () => climbNew("Fresh word, same prize.")); });
  on("#four", () => {
    tools.four = 0; S.hints++; $("#four").disabled = true;
    const wrong = shuffle([...new Set(ALL.filter(x => x !== w && x.pos === w.pos && x.syn.length && !related(x, w) && !x.syn.some(s => w.ant.includes(s))).map(x => x.syn[0]))].filter(s => gradeLink(w, kind, s, extras).r === "wrong")).slice(0, 3);
    while (wrong.length < 3) { const x = shuffle(ALL)[0].word; if (!wrong.includes(x) && gradeLink(w, kind, x, extras).r === "wrong") wrong.push(x); }
    $("#choices").innerHTML = shuffle([w[kind][0], ...wrong]).map(c => `<button class="btn">${esc(c)}</button>`).join("");
    $$("#choices button").forEach(b => b.onclick = () => { tries = 1; lock(b.textContent); }); $("#choices button").focus();
  });
}
function climbUp(a, ms) {
  answer(S.w, S.kind, true, ms); S.up++; S.score = S.up;
  if (S.up === PRIZES.length) return finish("1 krillion", "<p>All twelve steps. You're a krillionaire.</p>");
  climbNew(SAFE.includes(S.up) ? `${prize(S.up)} is now safe.` : "");
}
function climbShow(head, msg, button, then) { // the full answer, before the next step
  hush(); const w = S.w;
  app.innerHTML = `<div class="climb"><div class="stage"><p class="verdict ${head === "Right" ? "right" : ""}">${head}</p><p>${esc(msg)}</p><section class="answer">${wordInfo(w)}</section><div class="row"><button class="btn main" id="next">${button}</button>${hearButton}</div></div>${rungs(S.up)}</div>`;
  on("#say", () => say(w)); on("#next", then); $("#next").focus({ preventScroll: true });
}
function climbMiss(msg, a, ms) {
  const w = S.w;
  app.innerHTML = `<div class="climb"><div class="stage"><p class="verdict wrong">Wrong answer</p><p>${esc(msg)}</p><p class="soft">Your answer: ${esc(a)}</p><section class="answer">${wordInfo(w)}</section><div class="row"><button class="btn main" id="next">See results</button><button class="btn" id="flip">My answer should count</button>${hearButton}</div></div>${rungs(S.up)}</div>`;
  on("#say", () => say(w)); on("#flip", () => { T.add({ k: "e", w: w.word, kind: S.kind, a: a.trim().toLowerCase() }); climbUp(a, ms); });
  on("#next", () => { answer(w, S.kind, false, ms); S.score = SAFE.filter(x => x <= S.up).pop() || 0; finish(prize(S.score), "<p>That's what you had safe.</p>"); });
  $("#next").focus({ preventScroll: true });
}
