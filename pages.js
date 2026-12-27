// Navigation, the game library, words and achievements.
const PAGES = { play: ["Play", playPage], stats: ["Stats", statsPage], words: ["Words", wordsPage], awards: ["Achievements", awardsPage] };
const here = () => PAGES[location.hash.slice(1)] ? location.hash.slice(1) : "play";
function go(page) { if (page && page !== here()) location.hash = page; else render(); }
function render() {
  if (S) { if (S.total) record(true); stop(); }
  document.body.classList.remove("playing"); hush();
  const p = here(), s = T.state, from = xpFor(s.level), to = xpFor(s.level + 1);
  $("#rail").innerHTML = `<a class="brand" href="#play">Mouthful</a><div class="links">${Object.entries(PAGES).map(([id, [name]]) => `<a href="#${id}" ${id === p ? 'aria-current="page"' : ""}>${name}</a>`).join("")}</div>
    <p class="notice" id="unsaved" hidden>${HOST?.unsaved || "Not saving to disk. Your answers are waiting in this browser."}</p>
    <div class="player"><span class="stat"><b>${s.streak}</b> day streak</span><span class="stat"><b>${s.today.n}</b> today</span><div class="rank"><p><b>${s.rank}</b><span>Level ${s.level}</span></p><div class="track" title="${int(to - s.xp)} XP to level ${s.level + 1}"><i style="width:${(s.xp - from) / (to - from) * 100}%"></i></div></div></div>`;
  bar.innerHTML = "";
  document.title = `${PAGES[p][0]} · Mouthful`; saveNotice(); PAGES[p][1](); scrollTo(0, 0);
}
function saveNotice() { const e = $("#unsaved"); if (e) e.hidden = T.saved; }

function playPage() {
  const s = T.state, daily = s.dailies[dayOf(Date.now())], due = s.due.length;
  const best = id => { const b = s.best[GAMES[id].levels ? id + "-" + T.level : id]; return b == null ? "Not played yet" : `Best: ${GAMES[id].best(b)}`; };
  const tile = id => `<button class="tile-game" data-g="${id}">${cover(id)}<b>${GAMES[id].name}</b><span>${GAMES[id].byLevel?.[T.level] || GAMES[id].about}</span><small>${best(id)}</small></button>`;
  app.innerHTML = `<h1 class="sr">Play</h1><section class="heroes">
      <button class="hero" data-g="daily" ${daily ? "disabled" : ""}>${cover("daily")}<span class="hero-text"><b>Daily Challenge</b><span>${daily ? `Done: ${daily.score} of 10. The next one opens at midnight.` : GAMES.daily.about}</span>${daily ? "" : `<i class="btn main">Play today's ten</i>`}</span></button>
      <button class="hero" data-g="gauntlet">${cover("gauntlet")}<span class="hero-text"><b>The Gauntlet</b><span>${GAMES.gauntlet.about}</span><i class="btn main">Start lap 1</i></span></button>
      <button class="hero" data-g="review" ${due ? "" : "disabled"}>${cover("review")}<span class="hero-text"><b>Smart Review</b><span>${due ? `${int(due)} ${due === 1 ? "word is" : "words are"} ready to come back.` : s.seenWords ? "Nothing due yet. Words return just before you'd forget them." : "Play any game first. Your words come back here just before you'd forget them."}</span>${due ? `<i class="btn main">Review</i>` : ""}</span></button></section>
    <div class="head"><h2>Arcade</h2><div class="seg" role="group" aria-label="Difficulty">${LEVELS.map(l => `<button data-l="${l}" aria-pressed="${l === T.level}">${cap(l)}</button>`).join("")}</div></div>
    <section class="shelf">${["climb", "blitz", "survival", "match"].map(tile).join("")}</section>
    <h2>Training</h2><section class="shelf">${["explain", "name", "spell", "use", "scramble", "listen", "odd"].filter(id => id !== "listen" || canSay).map(tile).join("")}</section>`;
  $$("[data-g]").forEach(b => b.onclick = () => start(b.dataset.g));
  $$("[data-l]").forEach(b => b.onclick = () => { T.setLevel(b.dataset.l); const y = scrollY; playPage(); scrollTo(0, y); $(`[data-l=${T.level}]`).focus({ preventScroll: true }); });
}

const find = { text: "", status: "All", level: "all", show: 100, run: 0 };
function wordsPage() {
  app.innerHTML = `<div class="head"><h1>Words</h1><div class="filters"><input id="find" type="search" placeholder="Search ${int(TOTAL.all)} words" aria-label="Search words" value="${esc(find.text)}"><div class="seg" role="group" aria-label="Difficulty">${["all", ...LEVELS].map(l => `<button data-lv="${l}" aria-pressed="${l === find.level}">${cap(l)}</button>`).join("")}</div><div class="seg" role="group" aria-label="How well you know them">${["All", "Learning", "Known", "Mastered"].map(x => `<button data-s="${x}" aria-pressed="${x === find.status}">${x}</button>`).join("")}</div></div></div><div id="list"></div><p class="soft fine gap">Meanings come from Wiktionary, free to share under CC BY-SA 4.0, plus 1,500 written for this game.${HOST ? " Your history is kept only in this browser." : ""}</p>`;
  const back = r => { if (!r || !r.seen && !r.old) return "–"; const d = dayNum(dayOf(r.due)) - dayNum(dayOf(Date.now())); return r.due <= Date.now() ? "Now" : d <= 0 ? "Today" : d === 1 ? "Tomorrow" : `In ${d} days`; };
  const list = async () => {
    const run = ++find.run, s = T.state, q = find.text.toLowerCase().trim(); let rows, total;
    if (find.status === "All") { try { ({ rows, total } = await ask(`search?q=${encodeURIComponent(q)}&level=${find.level}&n=${find.show}`)); } catch { rows = null; } }
    else { rows = Object.keys(s.words).filter(n => WORD[n] && status(s.words[n]) === find.status && n.includes(q)).map(n => WORD[n]).filter(w => find.level === "all" || w.lvl === find.level).sort((a, b) => a.word < b.word ? -1 : 1); total = rows.length; }
    if (run !== find.run || !$("#list")) return;
    $("#list").innerHTML = !rows ? `<p class="empty">${NO_WORDS}</p>` : rows.length ? `<p class="soft fine">${int(total)} ${total === 1 ? "word" : "words"}</p>` + table(["Word", "Meaning", "Level", "Status", "Accuracy", "Comes back"], rows.slice(0, find.show).map(w => { const r = s.words[w.word], st = status(r); return [`<button class="link" data-word="${esc(w.word)}">${esc(w.word)}</button>`, `<span class="cut">${esc(cap(w.def))}</span>`, cap(w.lvl), `<span class="tag"><i class="${st}"></i>${st}</span>`, meter(r?.seen ? r.right / r.seen * 100 : null), back(r)]; })) + (total > find.show ? `<div class="row"><button class="btn" id="more">Show more</button></div>` : "") : `<p class="empty">${find.status === "All" ? "No words match." : "None yet. Words move here as you play."}</p>`;
    on("#more", () => { find.show += 300; list(); });
    $$("[data-word]").forEach(b => b.onclick = () => openWord(b.dataset.word));
  };
  let wait; $("#find").oninput = e => { find.text = e.target.value; find.show = 100; clearTimeout(wait); wait = setTimeout(list, 120); };
  const pick = (key, attr) => $$(`[data-${attr}]`).forEach(b => b.onclick = () => { find[key] = b.dataset[attr]; find.show = 100; $$(`[data-${attr}]`).forEach(x => x.setAttribute("aria-pressed", x === b)); list(); });
  pick("status", "s"); pick("level", "lv"); list();
}
async function openWord(name) {
  try { await lookup([name]); } catch { return; }
  const d = $("#card"), w = WORD[name]; if (!w) return;
  d.innerHTML = `${wordInfo(w)}<div class="row"><button class="btn main" id="shut">Close</button>${hearButton}</div>`;
  on("#shut", () => d.close()); on("#card #say", () => say(w)); d.onclick = e => { if (e.target === d) d.close(); }; d.showModal();
}
function awardsPage() {
  const s = T.state, have = earned(s).length;
  app.innerHTML = `<div class="head"><h1>Achievements</h1><p class="soft">${have} of ${BADGES.length} unlocked</p></div><section class="awards">${BADGES.map(b => { const n = Math.min(b.count(s), b.goal), got = n >= b.goal; return `<div class="award ${got ? "got" : ""}"><div><b>${b.name}</b><p>${b.about}</p>${got ? `<small class="tick">${ICONS.done}Unlocked</small>` : `<div class="track"><i style="width:${n / b.goal * 100}%"></i></div><small>${int(n)} of ${int(b.goal)}</small>`}</div></div>`; }).join("")}</section>`;
}
onhashchange = render;
T.load().then(async () => { try { TOTAL = await ask("meta"); await lookup(Object.keys(T.state.words)); } catch {} render(); });
