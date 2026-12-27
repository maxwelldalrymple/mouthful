// Marks answers. Pure functions, no page code. Tested by test.js.
const norm = s => s.toLowerCase().replace(/['’]/g, "").replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ").trim();

function forms(w) { // the word and its usual endings
  const f = new Set([w, w + "s", w + "es", w + "ed", w + "d", w + "ing", w + "ly", w + "r", w + "er", w + "est", w + "ness"]);
  if (w.endsWith("e")) ["ing", "ed", "er", "est", "y"].forEach(e => f.add(w.slice(0, -1) + e));
  if (w.endsWith("y")) ["ies", "ied", "ier", "iest", "ily", "iness"].forEach(e => f.add(w.slice(0, -1) + e));
  if (w.endsWith("ic")) f.add(w + "ally");
  return f;
}

function distance(a, b) { // letters wrong, missing, extra or swapped
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] !== b[j - 1]));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}

const plain = s => norm(s).replace(/\b(isnt|arent|doesnt|dont|didnt|wont|wouldnt|cant|cannot|couldnt|wasnt)\b/g, "not"); // every "n't" reads as "not"
const NOT = /\b(not|no|never|without|opposite|lack|lacks|lacking|less)( \w+){0,2} $/;
const REFUSE = /\b(not|no|never|without|refus\w*|unwilling|unable|impossible|hard|hates?|avoids?|wasnt)( \w+){0,3} $/;
function mentions(text, idea) { // yes, negated, or no. An idea written "!stop" counts only when denied: "can't be stopped"
  if (idea[0] === "!") {
    const m = new RegExp("\\b" + plain(idea.slice(1))).exec(text);
    return m && REFUSE.test(text.slice(0, m.index)) ? "yes" : "no";
  }
  const m = new RegExp("\\b" + plain(idea)).exec(text);
  if (!m) return "no";
  return NOT.test(text.slice(0, m.index)) ? "negated" : "yes";
}

// r: right | unsure (the player compares and decides) | wrong | retry
function gradeExplain(w, ans) {
  const t = plain(ans), own = forms(w.word);
  const rest = t.split(" ").filter(x => !own.has(x)).join(" ");
  if (rest.length < 3) return { r: "retry", msg: t ? "Explain it without using the word itself." : "Type what you think it means." };
  if (w.auto) { // dictionary words have no hand-picked ideas: two words of the real meaning, or a synonym, is enough
    const denied = NOT.test(plain(w.def) + " ") || /\b(not|no|never|without|lacking)\b/.test(plain(w.def)), hit = k => { const m = mentions(rest, k); return m === "yes" || denied && m === "negated"; };
    if (w.syn.concat(w.also || []).some(hit) || w.key[0].filter(hit).length >= Math.min(2, w.key[0].length)) return { r: "right", msg: "You've got the main idea." };
    return { r: "unsure", msg: "I can't tell from your wording. Compare it with the real meaning." };
  }
  const ideas = w.key.map(g => { const s = g.concat(w.syn).map(k => mentions(rest, k)); return s.includes("yes") ? "yes" : s.includes("negated") ? "negated" : "no"; });
  const opposite = w.ant.some(a => mentions(rest, a) === "yes");
  if (ideas.every(x => x === "yes")) return { r: "right", msg: "You've got the main idea." };
  if (opposite && ideas.every(x => x === "no")) return { r: "wrong", msg: "That sounds like the opposite." };
  return { r: "unsure", msg: "I can't tell from your wording. Compare it with the real meaning." };
}

// Expert "Explain it": the player has to rebuild the real meaning. Little words are given; every other word has to be matched.
const LITTLE = new Set("a an the of to in on at by for with from or and as is are be being been was were that which who whom whose this these those it its one ones any some all each every other another such used using use having has have had not no very more most less than into out up off over under about after before between through during without within upon etc especially usually often typically generally particularly do does done so if also only can may his her their your you he she they when where while something someone somebody".split(" "));
const root = t => trim(trim(t)); // twice, so studying and study both end up as "stud"
const trim = t => { for (const e of ["nesses", "ness", "ities", "ity", "ations", "ation", "ingly", "ings", "ing", "edly", "ed", "ies", "ions", "ion", "ment", "ally", "ly", "es", "s", "e", "y"]) if (t.endsWith(e) && t.length - e.length >= 3) return t.slice(0, -e.length); return t; };
const pieces = def => (def.match(/[\p{L}\p{N}'’]+|[^\p{L}\p{N}'’]+/gu) || []).map(t => { const n = norm(t).replace(/ /g, ""); return { t, need: n.length > 1 && !LITTLE.has(n), n }; });
const needed = def => new Set(pieces(def).filter(p => p.need).map(p => root(p.n))).size;
const ending = (a, b) => forms(a).has(b) && b !== a.slice(0, -1) + "y"; // store and story are different words
function gradeExact(w, ans, had = []) { // had = words matched on earlier tries
  const said = norm(ans).split(" ").filter(Boolean).concat(had), same = n => said.some(s => s === n || ending(n, s) || ending(s, n) || (s.length > 5 && n.length > 5 && root(s) === root(n)) || (n.length > 5 && s[0] === n[0] && distance(s, n) <= 1));
  const parts = pieces(w.def).map(p => ({ ...p, hit: p.need && same(p.n) })), all = needed(w.def), left = new Set(parts.filter(p => p.need && !p.hit).map(p => root(p.n))).size;
  return { r: left ? "retry" : "right", msg: left ? `${all - left} of ${all} words matched.` : "You matched the definition.", parts, had: parts.filter(p => p.hit).map(p => p.n) };
}

function gradeWord(w, ans, strict) {
  const t = norm(ans).replace(/ /g, "");
  if (!t) return { r: "retry", msg: "Type the word." };
  if (t === w.word) return { r: "right", msg: "Exactly right." };
  if (strict) return { r: "wrong", msg: distance(t, w.word) <= 2 ? "So close. Check the letters." : "Not that one." };
  if (forms(w.word).has(t)) return { r: "right", msg: "Right word, slightly different ending." };
  if (w.syn.some(s => norm(s).replace(/ /g, "") === t)) return { r: "retry", msg: `Good synonym, but I want a different word. It starts with "${w.word[0]}".` };
  if (w.word.length > 5 && distance(t, w.word) <= 1) return { r: "right", msg: "Right word. Watch the spelling." };
  return { r: "wrong", msg: "Not that one." };
}

function gradeSentence(w, ans) {
  const own = forms(w.word), all = norm(ans).split(" ").filter(Boolean);
  if (!all.some(x => own.has(x))) return { r: "retry", msg: `Your sentence needs the word "${w.word}".` };
  if (all.length < 6) return { r: "retry", msg: "Make it longer, so the sentence shows what the word means." };
  if (norm(ans) === norm(w.ex)) return { r: "retry", msg: "That's my example. Write your own." };
  return { r: "unsure", msg: "Swap in the meaning below. Does your sentence still make sense?" };
}

function gradeLink(w, kind, ans, extra = []) {
  const flat = s => norm(s).replace(/ /g, ""), t = flat(ans);
  if (!t) return { r: "retry", msg: "Type a word." };
  if (forms(w.word).has(t)) return { r: "retry", msg: "That's the same word. Try another." };
  const hit = list => list.some(s => { const f = flat(s); return f === t || (f.length > 5 && f[0] === t[0] && distance(f, t) <= 1); });
  if (hit(w[kind].concat(extra))) return { r: "right", msg: "That counts." };
  if (hit(w[kind === "syn" ? "ant" : "syn"])) return { r: "wrong", msg: kind === "syn" ? "That's an antonym. You needed a synonym." : "That's a synonym. You needed an antonym." };
  return { r: "wrong", msg: "That isn't on my list." };
}
if (typeof module !== "undefined") module.exports = { gradeExact, needed, norm, forms, distance, gradeExplain, gradeWord, gradeSentence, gradeLink };
