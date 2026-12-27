// Cover art, drawn in code: one deep colour and its light tint per game. Every cover is 320 x 200.
const DISPLAY = `font-family="DIN Condensed, Avenir Next Condensed, Arial Narrow, sans-serif" font-weight="700"`;
const type = (x, y, s, size, c, more = "") => `<text x="${x}" y="${y}" font-size="${size}" fill="${c}" ${DISPLAY} ${more}>${s}</text>`;
const TINT = { // [field, shape, light]
  daily: ["#4a1518", "#7d2529", "#f3d9d3"], gauntlet: ["#17191d", "#3b4048", "#e9ebee"], climb: ["#0f2f3a", "#1d5364", "#cfe6ec"], blitz: ["#5b3a08", "#8f600f", "#fbe6bd"],
  survival: ["#2b1230", "#5a2a63", "#ecd6ef"], match: ["#14264d", "#2a4a8c", "#d3def5"], review: ["#0f3326", "#1f6249", "#cdebdd"], explain: ["#2a2d33", "#4a4f59", "#eceef1"],
  name: ["#4b2312", "#81411f", "#f7dccd"], spell: ["#10303f", "#205871", "#cfe5ef"], use: ["#241c45", "#463880", "#dcd6f3"], scramble: ["#3f3210", "#6d5820", "#f3e8c6"], listen: ["#0d3533", "#1c635f", "#cbebe8"], odd: ["#3a1a2a", "#6b3350", "#f1d6e3"],
};
const ART = {
  daily: (s, l) => type(-8, 252, dayOf(Date.now()).slice(8), 330, s, 'letter-spacing="-8"') + type(300, 34, new Date().toLocaleDateString("en-CA", { weekday: "long", timeZone: "America/Toronto" }), 24, l, 'text-anchor="end"'),
  gauntlet: (s, l) => ["Explain", "Name", "Spell", "Scramble", "Listen", "Match", "Use"].map((w, i) => type(18, 36 + i * 27, w, 33, i === 2 ? l : s) + `<path d="M150 ${25 + i * 27}H302" stroke="${i === 2 ? l : s}" stroke-width="${i === 2 ? 3 : 1.5}"/>`).join(""),
  climb: (s, l) => Array.from({ length: 12 }, (_, i) => `<rect x="${20 + i * 23.6}" y="${178 - i * 13}" width="20" height="${22 + i * 13}" fill="${i === 11 ? l : s}"/>`).join(""),
  blitz: (s, l) => type(-6, 214, "60", 290, s, 'letter-spacing="-8"') + `<path d="M228 24V176" stroke="${s}" stroke-width="3"/><path d="M228 24V82" stroke="${l}" stroke-width="3"/>` + type(244, 48, "seconds", 25, l),
  survival: (s, l) => `<rect x="46" y="38" width="60" height="124" fill="${l}"/><rect x="130" y="38" width="60" height="124" fill="${l}"/><rect x="215.500" y="39.500" width="57" height="121" fill="none" stroke="${s}" stroke-width="3"/>`,
  match: (s, l) => `<g fill="none" stroke="${s}" stroke-width="2.500"><path d="M70 40C170 40 150 160 250 160M70 100C170 100 150 40 250 40"/><path d="M70 160C170 160 150 100 250 100" stroke="${l}"/></g>${[40, 100, 160].map(y => `<rect x="54" y="${y - 8}" width="16" height="16" fill="${l}"/><circle cx="258" cy="${y}" r="8" fill="${l}"/>`).join("")}`,
  review: (s, l) => `<path d="M24 30C50 120 70 140 90 146V30C122 104 142 118 170 124V30C206 82 232 92 300 98" fill="none" stroke="${l}" stroke-width="4" stroke-linejoin="round"/><path d="M24 172H300" stroke="${s}" stroke-width="3"/>`,
  explain: (s, l) => type(14, 206, "Aa", 240, s) + `<path d="M226 60H300M226 84H300M226 108H270" stroke="${l}" stroke-width="4"/>`,
  name: (s, l) => type(34, 138, "w", 130, l) + type(212, 138, "d", 130, l) + `<path d="M36 156H84M96 156H144M156 156H204M216 156H264" stroke="${s}" stroke-width="6"/>`,
  spell: (s, l) => type(160, 142, "ˈspɛl", 122, l, 'text-anchor="middle" style="font-family:-apple-system,system-ui,sans-serif;font-weight:200"'),
  use: (s, l) => type(8, 300, "“", 400, s) + `<path d="M176 78H300M176 104H300M176 130H252" stroke="${s}" stroke-width="5"/><path d="M212 104H262" stroke="${l}" stroke-width="5"/>`,
  scramble: (s, l) => [["d", 30, 172], ["r", 104, 128], ["o", 160, 190], ["w", 226, 146]].map(([c, x, y], i) => type(x, y, c, 160, i % 2 ? l : s)).join(""),
  listen: (s, l) => Array.from({ length: 44 }, (_, i) => { const h = 6 + 120 * Math.exp(-((i - 16) ** 2) / 70) * (.45 + .55 * Math.abs(Math.sin(i * 1.7))) + 60 * Math.exp(-((i - 33) ** 2) / 24) * Math.abs(Math.cos(i * 1.3)); return `<rect x="${18 + i * 6.5}" y="${100 - h / 2}" width="3" height="${h}" fill="${i < 20 ? l : s}"/>`; }).join(""),
  odd: (s, l) => Array.from({ length: 28 }, (_, i) => { const x = 40 + i % 7 * 40, y = 40 + Math.floor(i / 7) * 40; return i === 18 ? `<rect x="${x - 11}" y="${y - 11}" width="22" height="22" fill="${l}"/>` : `<circle cx="${x}" cy="${y}" r="9" fill="${s}"/>`; }).join(""),
};
const cover = id => `<svg class="cover" viewBox="0 0 320 200" preserveAspectRatio="${{ daily: "xMinYMin", gauntlet: "xMinYMid" }[id] || "xMidYMid"} slice" aria-hidden="true" style="background:${TINT[id][0]}">${ART[id](TINT[id][1], TINT[id][2])}</svg>`;
const icon = d => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICONS = { sound: icon('<path d="M4 10v4h4l5 4V6L8 10zM17 9a4 4 0 0 1 0 6"/>'), back: icon('<path d="M18 6L6 18M6 6l12 12"/>'), done: icon('<path d="M5 12.500l4.500 4.500L19 7"/>') };
