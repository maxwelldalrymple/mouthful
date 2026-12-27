// The stats page: everything is worked out from the log for the chosen dates.
const fmtDay = (key, o = { month: "short", day: "numeric" }) => new Date(key + "T12:00:00Z").toLocaleDateString("en-CA", { timeZone: "UTC", ...o });
const mins = ms => ms < 6e4 ? `${Math.round(ms / 1000)} s` : ms < 36e5 ? `${Math.round(ms / 6e4)} min` : `${(ms / 36e5).toFixed(1)} h`;
const pct = v => `${Math.round(v)}%`, secs = v => `${v.toFixed(1)} s`, int = v => Math.round(v).toLocaleString("en-CA");
const view = { days: 30, level: "all" };

function sum(list) { const n = list.length, ok = list.reduce((x, r) => x + r.ok, 0), ms = list.reduce((x, r) => x + r.ms, 0); return { n, ok, ms, xp: list.reduce((x, r) => x + r.x, 0), acc: n ? ok / n * 100 : null, sec: n ? ms / n / 1000 : null }; }
function buckets(list, s, days) { // one per day, or per week when the range is long
  const today = dayNum(dayOf(Date.now())), first = days ? today - days + 1 : Math.min(today - 6, ...list.map(r => dayNum(r.d))), step = today - first > 45 ? 7 : 1, out = [];
  const known = Object.keys(s.days).sort();
  for (let end = today; end >= first; end -= step) out.unshift({ from: Math.max(first, end - step + 1), end, list: [] });
  for (const r of list) { const n = dayNum(r.d), b = out[out.length - 1 - Math.floor((today - n) / step)]; if (b) b.list.push(r); }
  let i = 0, mastered = 0;
  return out.map(b => { while (i < known.length && dayNum(known[i]) <= b.end) mastered = s.days[known[i++]].mastered; return { ...sum(b.list), mastered, label: b.from === b.end ? fmtDay(dayKey(b.end)) : `${fmtDay(dayKey(b.from))} to ${fmtDay(dayKey(b.end))}` }; });
}
const nice = m => { if (m <= 4) return Math.max(1, Math.ceil(m)); const p = 10 ** Math.floor(Math.log10(m)); return [1, 2, 4, 5, 10].map(k => k * p).find(v => v >= m); };
function chart({ title, now, points, get, fmt, line, max }) {
  const W = 340, H = 130, L = 34, B = 18, vals = points.map(get), hi = max || nice(Math.max(...vals.map(v => v ?? 0), 0)), w = (W - L - 6) / points.length;
  const x = i => L + w * (i + .5), y = v => 8 + (H - B - 8) * (1 - v / hi), base = y(0);
  let marks = "";
  if (line) {
    let d = "", open = false; vals.forEach((v, i) => { if (v == null) return; d += `${open ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`; open = true; });
    marks = `<path d="${d}" class="line"/>`; if (vals.filter(v => v != null).length < 32) marks += vals.map((v, i) => v == null ? "" : `<circle class="dot" cx="${x(i)}" cy="${y(v)}" r="4"/>`).join("");
  } else marks = vals.map((v, i) => { if (!v) return ""; const bw = Math.min(24, Math.max(2, w - 2)), h = base - y(v), r = Math.min(4, bw / 2, h), l = x(i) - bw / 2; return `<path class="barm" data-b="${i}" d="M${l} ${base}v${-(h - r)}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}v${h - r}z"/>`; }).join("");
  const id = charts.push({ points, get, fmt }) - 1;
  return `<figure class="chart" data-c="${id}"><figcaption>${title}<b>${now}</b></figcaption><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${title} over time. The table below has the numbers.">
    ${[hi, hi / 2, 0].map(v => `<path class="grid" d="M${L} ${y(v)}H${W - 6}"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v % 1 ? v.toFixed(1) : v >= 1000 ? v / 1000 + "k" : v}</text>`).join("")}
    ${marks}<path class="cross" d="M0 8V${base}" visibility="hidden"/><text x="${L}" y="${H - 3}">${points[0].label.split(" to ")[0]}</text><text x="${W - 6}" y="${H - 3}" text-anchor="end">Today</text></svg><div class="tip" hidden></div></figure>`;
}
let charts = [];
function hoverCharts() {
  $$(".chart").forEach(f => {
    const c = charts[f.dataset.c], svg = $("svg", f), tip = $(".tip", f), cross = $(".cross", f);
    svg.onpointermove = e => {
      const box = svg.getBoundingClientRect(), px = (e.clientX - box.left) / box.width * 340, i = Math.max(0, Math.min(c.points.length - 1, Math.floor((px - 34) / (300 / c.points.length)))), cx = 34 + 300 / c.points.length * (i + .5), v = c.get(c.points[i]);
      cross.setAttribute("transform", `translate(${cx} 0)`); cross.setAttribute("visibility", "visible");
      tip.hidden = false; tip.innerHTML = `<b>${v == null ? "No games" : c.fmt(v)}</b> ${c.points[i].label}`; tip.style.left = `${Math.max(22, Math.min(78, cx / 3.4))}%`;
    };
    svg.onpointerleave = () => { tip.hidden = true; cross.setAttribute("visibility", "hidden"); };
  });
}
const table = (heads, rows) => `<div class="scroll"><table><thead><tr>${heads.map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
const meter = v => v == null ? "–" : `<span class="meter"><i style="width:${v}%"></i></span>${pct(v)}`;

function statsPage() {
  const s = T.state; charts = [];
  const today = dayNum(dayOf(Date.now())), at = r => view.level === "all" || r.l === view.level, inside = (r, back) => { const n = dayNum(r.d); return !view.days || n > today - view.days * (back + 1) && n <= today - view.days * back; };
  const list = s.list.filter(r => at(r) && inside(r, 0)), now = sum(list), was = view.days ? sum(s.list.filter(r => at(r) && inside(r, 1))) : null, pts = buckets(list, s, view.days);
  const delta = (a, b, fmt, less) => { if (!was || a == null || b == null || !was.n) return ""; const d = a - b; return Math.abs(d) < .05 ? `<small>Same as before</small>` : `<small class="${d > 0 !== !!less ? "good" : "bad"}">${d > 0 ? "▲" : "▼"} ${fmt(Math.abs(d))}</small>`; };
  const by = (key, keys) => keys.map(k => ({ k, ...sum(list.filter(r => r[key] === k)) }));
  const tough = Object.entries(list.reduce((m, r) => { const o = m[r.w] = m[r.w] || { n: 0, miss: 0 }; o.n++; o.miss += !r.ok; return m; }, {})).filter(([, o]) => o.miss).sort((a, b) => b[1].miss - a[1].miss || a[1].n - b[1].n).slice(0, 8);
  const weeks = 26, start = today - (weeks - 1) * 7 - new Date(today * DAY).getUTCDay(), most = Math.max(1, ...Object.values(s.days).map(d => d.n));
  const count = { New: 0, Learning: 0, Known: 0, Mastered: 0 }; Object.values(s.words).forEach(w => count[status(w)]++); delete count.New;
  const tile = (label, v, d = "") => `<div><span>${label}</span><b>${v}</b>${d}</div>`;
  app.innerHTML = `<div class="head"><h1>Stats</h1><div class="filters"><div class="seg" role="group" aria-label="Dates">${[[7, "7 days"], [30, "30 days"], [90, "90 days"], [0, "All time"]].map(([d, t]) => `<button data-days="${d}" aria-pressed="${view.days === d}">${t}</button>`).join("")}</div>
      <div class="seg" role="group" aria-label="Difficulty">${["all", ...LEVELS].map(l => `<button data-lv="${l}" aria-pressed="${view.level === l}">${cap(l)}</button>`).join("")}</div></div></div>
    ${s.answers ? "" : `<p class="empty">Nothing here yet. Play one game and your numbers start filling in.</p>`}
    <section class="kpis">${tile("Answers", int(now.n), was && delta(now.n, was.n, int))}${tile("Accuracy", now.acc == null ? "–" : pct(now.acc), was && delta(now.acc, was.acc, v => Math.round(v) + " pts"))}${tile("Time per answer", now.sec == null ? "–" : secs(now.sec), was && delta(now.sec, was.sec, secs, true))}${tile("Time played", mins(now.ms), was && delta(now.ms, was.ms, mins))}${tile("XP earned", int(now.xp), was && delta(now.xp, was.xp, int))}${tile("Best combo", Math.max(0, ...list.map(r => r.c)))}${tile("Day streak", s.streak, `<small>Longest ${s.streakBest}</small>`)}${tile("Words mastered", s.masteredNow, `<small>of ${int(TOTAL.all)}</small>`)}</section>
    ${was?.n ? `<p class="soft fine">Arrows compare with the ${view.days} days before.</p>` : ""}
    <h2>Over time</h2><section class="charts">
      ${chart({ title: "Answers", now: int(now.n), points: pts, get: p => p.n, fmt: v => `${int(v)} answers` })}
      ${chart({ title: "Accuracy", now: now.acc == null ? "–" : pct(now.acc), points: pts, get: p => p.acc, fmt: pct, line: true, max: 100 })}
      ${chart({ title: "Seconds per answer", now: now.sec == null ? "–" : secs(now.sec), points: pts, get: p => p.sec, fmt: secs, line: true })}
      ${chart({ title: "Minutes played", now: mins(now.ms), points: pts, get: p => p.ms / 6e4, fmt: v => mins(v * 6e4) })}
      ${chart({ title: "XP", now: int(now.xp), points: pts, get: p => p.xp, fmt: v => `${int(v)} XP` })}
      ${chart({ title: "Words mastered, all levels", now: s.masteredNow, points: pts, get: p => p.mastered, fmt: v => `${v} words`, line: true })}</section>
    <details><summary>Show these numbers as a table</summary>${table(["When", "Answers", "Accuracy", "Per answer", "Played", "XP", "Mastered"], pts.filter(p => p.n).reverse().map(p => [p.label, p.n, pct(p.acc), secs(p.sec), mins(p.ms), p.xp, p.mastered]))}</details>
    <h2>Days played</h2><div class="heat" role="img" aria-label="Days played in the last ${weeks} weeks">${Array.from({ length: today - start + 1 }, (_, i) => { const k = dayKey(start + i), n = s.days[k]?.n || 0; return `<i data-h="${n ? Math.ceil(n / most * 4) : 0}" title="${fmtDay(k)}: ${n} answers"></i>`; }).join("")}</div>
    <h2>${int(s.seenWords)} of ${int(TOTAL.all)} words met</h2><div class="stack">${Object.entries(count).filter(([, n]) => n).map(([k, n]) => `<i class="${k}" style="flex:${n}"></i>`).join("")}</div><ul class="legend">${Object.entries(count).map(([k, n]) => `<li><i class="${k}"></i>${k} <b>${n}</b></li>`).join("")}</ul>
    <h2>By game</h2>${table(["Game", "Finished", "Best", "Answers", "Accuracy", "Per answer", "Played"], by("g", Object.keys(GAMES)).map(g => { const ss = s.sessions.filter(r => r.g === g.k && !r.q && (!view.days || dayNum(dayOf(r.t)) > today - view.days)), b = s.best[g.k]; return [GAMES[g.k].name, ss.length, b == null ? "–" : GAMES[g.k].best(b), g.n, meter(g.acc), g.sec == null ? "–" : secs(g.sec), g.n ? mins(g.ms) : "–"]; }))}
    <p class="soft fine">Finished counts every level. Best is your all-time best.</p>
    <div class="cols"><section><h2>By skill</h2>${table(["Skill", "Answers", "Accuracy"], by("y", Object.keys(TYPE_NAMES)).filter(r => r.n).map(r => [TYPE_NAMES[r.k], r.n, meter(r.acc)]))}<h2>By level</h2>${table(["Level", "Answers", "Accuracy"], by("l", LEVELS).map(r => [cap(r.k), r.n, meter(r.acc)]))}</section>
    <section><h2>Toughest words</h2>${tough.length ? table(["Word", "Missed", "Tries"], tough.map(([w, o]) => [`<button class="link" data-word="${w}">${w}</button>`, o.miss, o.n])) : `<p class="soft">No misses in these dates.</p>`}
      <h2>Recent games</h2>${s.sessions.length ? table(["Game", "Result", "When"], s.sessions.slice(-8).reverse().map(r => [GAMES[r.g].name, r.q ? "Left early" : r.p ? `${r.ok} of ${r.n}` : GAMES[r.g].best(r.score), new Date(r.t).toLocaleString("en-CA", { timeZone: "America/Toronto", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" })])) : `<p class="soft">No games yet.</p>`}</section></div>`;
  $$("[data-days]").forEach(b => b.onclick = () => { view.days = +b.dataset.days; statsPage(); $(`[data-days="${view.days}"]`).focus(); });
  $$("[data-lv]").forEach(b => b.onclick = () => { view.level = b.dataset.lv; statsPage(); $(`[data-lv="${view.level}"]`).focus(); });
  $$("[data-word]").forEach(b => b.onclick = () => openWord(b.dataset.word)); hoverCharts();
}
