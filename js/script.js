gsap.registerPlugin(ScrollTrigger, Draggable, InertiaPlugin);

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const press = (buttons, active) => buttons.forEach((b) => b.setAttribute("aria-pressed", b === active));

function goTo(hash) {
  const target = $(hash);
  if (!target) return;
  history.pushState(null, "", hash);
  target.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: target.matches(".flip") ? "center" : "start" });
  if (target.matches(".flip")) flip(target, true);
}
$$('a[href^="#"]:not([data-loose])').forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); goTo(a.hash); }));

/* Foil follows the pointer */
addEventListener("pointermove", (e) => {
  document.documentElement.style.setProperty("--mx", (e.clientX / innerWidth).toFixed(3));
  document.documentElement.style.setProperty("--my", (e.clientY / innerHeight).toFixed(3));
}, { passive: true });

/* Landing: the sticker swarm. Scroll moves it from the name, through three projects, into the album. */
const landing = $("#home"), scene = $(".scene");
if (!calm) landing.classList.add("is-live"); // set now, so the page has its full height before any #link jump
function splitWords(line) {
  line.innerHTML = line.textContent.split(" ").map((word) => `<span><span>${word}</span></span>`).join(" ");
  return $$("span > span", line);
}
import("./swarm.js?v=5")
  .then(({ createSwarm }) => createSwarm($("#swarm"), { lines: ["ABDULAZIZ", "ABDULDAIM"], nodes: CITY_NODES, pipes: CITY_PIPES }))
  .then(({ state }) => {
    landing.classList.add("has-swarm");
    if (calm) return;
    gsap.from(state, { intro: 1, duration: 2.6, ease: "power2.out" });
    gsap.from(".intro .tagline, .intro .actions", { y: 40, autoAlpha: 0, duration: 0.9, ease: "expo.out", stagger: 0.12, delay: 1.5 });
    const story = gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: landing, start: "top top", end: "bottom bottom", scrub: 0.7 } });
    story.to(".intro", { yPercent: -18, autoAlpha: 0, duration: 0.35 }, 0.15);
    [["engine", "#17213d"], ["water", "#ecc65a"], ["ball", "#3b7254"]].forEach(([key, color], i) => {
      const line = `.chapter-${key}`, words = splitWords($(line)), at = 0.15 + i * 1.6;
      story.to(state, { stage: i + 1, duration: 1 }, at)
        .to(scene, { backgroundColor: color, duration: 0.35 }, at + 0.3)
        .set(line, { autoAlpha: 1 }, at + 0.55)
        .fromTo(words, { yPercent: 115, rotation: 8 }, { yPercent: 0, rotation: 0, duration: 0.3, stagger: 0.03, ease: "power3.out" }, at + 0.55)
        .to(words, { yPercent: -115, duration: 0.2, stagger: 0.015, ease: "power2.in" }, at + 1.42)
        .set(line, { autoAlpha: 0 }, at + 1.78);
    });
    // The album slides up behind the last screen of scroll, so the burst uncovers it
    story.to(scene, { backgroundColor: "rgba(11, 63, 209, 0)", duration: 0.3 }, 4.9)
      .to(state, { stage: 4, duration: 0.95 }, 4.9)
      .set(scene, { autoAlpha: 0 }, 5.85);
  })
  .catch((error) => {
    landing.classList.remove("is-live", "has-swarm");
    ScrollTrigger.refresh();
    console.warn("Landing scene unavailable:", error);
  });

/* 3D engines. Without WebGL, or opened straight from disk, the foil stands on its own. */
const engines = {};
import("./engine.js?v=5").then(({ createEngine }) => {
  engines.hero = createEngine($("#hero-engine"));
  engines.big = createEngine($("#big-engine"));
  engines.big.set({ yaw: 0.55, tilt: 0.22 });
  showCycle(cycle);
}).catch((error) => console.warn("3D engine unavailable:", error));
$("#album").addEventListener("pointermove", (e) =>
  engines.hero?.set({ yaw: 0.5 + (e.clientX / innerWidth - 0.35) * 0.9, tilt: 0.2 + (e.clientY / innerHeight - 0.5) * 0.5 }));

/* Loose stickers: drag one into its slot, or just click it.
   On touch screens they are tap only, because a draggable this big would swallow page scrolling. */
const touch = matchMedia("(pointer: coarse)").matches;
if (touch) $("#hero-hint").textContent = "Tap to stick me in";
function stick(sticker, then) {
  const first = !sticker.classList.contains("is-stuck");
  sticker.classList.add("is-stuck");
  gsap.timeline({ onComplete: then })
    .to(sticker, { x: 0, y: 0, rotation: 0, scale: 1.07, duration: calm ? 0 : 0.28, ease: "power3.out" })
    .to(sticker, { scale: 1, duration: calm ? 0 : 0.5, ease: "back.out(3)" });
  if (first && !calm) gsap.fromTo(sticker.parentElement, { borderColor: "#fff" }, { borderColor: "#ecc65a", duration: 1.2 });
}
$$("[data-loose]").forEach((sticker) => {
  const slot = sticker.parentElement;
  const { x, y, r } = sticker.dataset;
  gsap.set(sticker, { xPercent: 0, x: () => slot.offsetWidth * x / 100, y: () => slot.offsetHeight * y / 100, rotation: +r });
  let dragged = false;
  sticker.addEventListener("click", (e) => {
    e.preventDefault();
    if (!dragged) stick(sticker, () => goTo(sticker.hash));
  });
  if (!touch) Draggable.create(sticker, {
    type: "x,y", zIndexBoost: false, dragClickables: true, allowContextMenu: true, minimumMovement: 6,
    onPress() { dragged = false; },
    onDragStart() { dragged = true; gsap.to(sticker, { scale: 1.04, duration: 0.2 }); },
    onDrag() { gsap.to(sticker, { rotation: gsap.utils.clamp(-14, 14, this.deltaX * 1.2), duration: 0.4, overwrite: "auto" }); },
    onDragEnd() {
      const near = Math.hypot(this.x / slot.offsetWidth, this.y / slot.offsetHeight) < 0.3;
      if (near) stick(sticker, sticker.id === "hero-foil" ? () => goTo(sticker.hash) : undefined);
      else gsap.to(sticker, { scale: 1, duration: 0.3 });
    },
  });
});

/* Turbofan: one function owns everything that depends on the flight number */
const copy = $("#turbofan"), slider = $("#cycle");
let engineId = "31", cycle = 1;
const CAP = 126.66; // chart height in flights, just above the model's 125 limit
const chartPath = (values) => "M" + values.map((v, i) => `${(i / (values.length - 1) * 400).toFixed(1)} ${(130 - Math.min(v, 125) / CAP * 130).toFixed(1)}`).join("L");
function showCycle(n) {
  const { life, left } = ENGINES[engineId];
  cycle = gsap.utils.clamp(1, life.length, Math.round(n));
  const model = life[cycle - 1];
  const status = model < 30 ? "replace" : model < 60 ? "watch" : "healthy";
  slider.value = cycle;
  $("#cycle-out").textContent = cycle;
  $("#life-model").textContent = Math.round(model);
  $("#life-true").textContent = left + life.length - cycle;
  if (copy.dataset.status !== status) {
    copy.dataset.status = status;
    $("#engine-word").textContent = { healthy: "Healthy", watch: "Watch it", replace: "Replace it" }[status];
    if (!calm) gsap.fromTo(".engine-status", { scale: 1.25, rotation: -4 }, { scale: 1, rotation: 0, transformOrigin: "0 100%", duration: 0.5, ease: "back.out(3)" });
  }
  const x = (cycle - 1) / (life.length - 1) * 400;
  $("#line-now").setAttribute("d", `M${x} 0V130`);
  engines.big?.set({ wear: 1 - model / 125 });
}
function showEngine(id) {
  engineId = id;
  const { life, left } = ENGINES[id];
  slider.max = life.length;
  $("#line-model").setAttribute("d", chartPath(life));
  $("#line-true").setAttribute("d", chartPath(life.map((_, i) => left + life.length - 1 - i)));
  showCycle(cycle);
}
$("#engine-pick").innerHTML = Object.keys(ENGINES).map((id) => `<button type="button" data-id="${id}" aria-label="Engine ${id}">${id}</button>`).join("");
$$("#engine-pick button").forEach((b, _, all) => b.addEventListener("click", () => { press(all, b); showEngine(b.dataset.id); }));
slider.addEventListener("input", () => showCycle(+slider.value));
press($$("#engine-pick button"), $("#engine-pick button"));
showEngine("31");
let turn = null;
const stage = $(".turbofan-stage");
stage.addEventListener("pointerdown", (e) => { turn = { x: e.clientX, y: e.clientY }; stage.setPointerCapture(e.pointerId); });
stage.addEventListener("pointermove", (e) => {
  if (!turn || !engines.big) return;
  const { yaw, tilt } = engines.big.state;
  engines.big.set({ yaw: yaw + (e.clientX - turn.x) * 0.008, tilt: gsap.utils.clamp(-0.6, 0.7, tilt + (e.clientY - turn.y) * 0.005) });
  turn = { x: e.clientX, y: e.clientY };
});
["pointerup", "pointercancel"].forEach((type) => stage.addEventListener(type, () => { turn = null; }));

/* AquaGrid */
const city = $("#city");
const at = (id) => [60 + CITY_NODES[id].x * 10, 850 - CITY_NODES[id].y * 8.6];
const broken = new Set();
let crisis = { supply: 1, demand: 1 };
city.innerHTML = CITY_PIPES.map(([a, b], i) => {
  const [x1, y1] = at(a), [x2, y2] = at(b);
  const line = (c) => `<line class="${c}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  return `<g class="pipe" role="button" tabindex="0" data-pipe="${i}" aria-label="Pipe from ${CITY_NODES[a].label} to ${CITY_NODES[b].label}">${line("wall")}${line("water")}${line("hit")}</g>`;
}).join("") + Object.entries(CITY_NODES).map(([id, n]) => {
  const [x, y] = at(id), r = { reservoir: 50, junction: 22, district: 45 }[n.kind];
  const fill = { reservoir: "#2a4a94", junction: "#fff", district: "#fff" }[n.kind];
  const level = n.kind === "district" ? `<clipPath id="clip-${id}"><circle cx="${x}" cy="${y}" r="${r - 4}"/></clipPath><rect id="level-${id}" clip-path="url(#clip-${id})" x="${x - r}" y="${y - r}" width="${r * 2}" height="${r * 2}" fill="${n.critical ? "#eaa59e" : "#b0d6e3"}"/><text class="pct" id="pct-${id}" x="${x}" y="${y + 10}"></text>` : "";
  const label = n.kind === "junction" ? "" : `<text ${n.kind === "district" ? `class="beside" x="${x + r + 14}" y="${y + 10}"` : `x="${x}" y="${y + r + 34}"`}>${n.label.replace(" Reservoir", "")}</text>`;
  return `<g class="node" pointer-events="none"><circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>${level}${label}</g>`;
}).join("");
const water = $$(".pipe .water");
function showCity() {
  const result = runCity({ ...crisis, broken: [...broken] });
  $$(".pipe").forEach((pipe, i) => {
    pipe.classList.toggle("broken", broken.has(i));
    pipe.setAttribute("aria-pressed", broken.has(i));
    const flow = result.flows[i];
    water[i].style.strokeWidth = flow ? 4 + Math.abs(flow) / 45 : 0;
    water[i].dataset.flow = Math.sign(flow) * (0.5 + Math.abs(flow) / 300);
  });
  for (const [id, pct] of Object.entries(result.districts)) {
    const [, y] = at(id);
    $(`#pct-${id}`).textContent = Math.round(pct);
    gsap.to(`#level-${id}`, { attr: { y: y + 45 - 0.9 * pct }, duration: calm ? 0 : 0.8, ease: "power3.out" });
  }
  const hospital = result.districts.D_H;
  $("#city-verdict").textContent = `The city gets ${result.total}% of the water it needs. ` +
    (hospital === 100 ? "The hospital is fully supplied." : `The hospital gets ${hospital}%.`);
}
function togglePipe(pipe) {
  const i = +pipe.dataset.pipe;
  broken.has(i) ? broken.delete(i) : broken.add(i);
  press($$("#crisis-pick button"), null);
  showCity();
}
$$(".pipe").forEach((pipe) => {
  pipe.addEventListener("click", () => togglePipe(pipe));
  pipe.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); togglePipe(pipe); } });
});
$$("#crisis-pick button").forEach((b, _, all) => b.addEventListener("click", () => {
  press(all, b);
  broken.clear();
  if ("broken" in b.dataset) broken.add(HOSPITAL_MAIN);
  crisis = { supply: +b.dataset.supply, demand: +b.dataset.demand };
  showCity();
}));
showCity();
if (!calm) {
  let offset = 0;
  const run = (_, delta) => {
    offset += delta * 0.06;
    for (const line of water) line.style.strokeDashoffset = -offset * line.dataset.flow;
  };
  ScrollTrigger.create({ trigger: city, onToggle: (self) => gsap.ticker[self.isActive ? "add" : "remove"](run) });
}

/* Seasons: one dot per match, grouped by result */
const pitch = $("#pitch"), pen = pitch.getContext("2d"), seasonSlider = $("#season");
const dots = Array.from({ length: 380 }, () => ({ x: 0, y: 0, size: 1 }));
const COLORS = { h: "#ecc65a", d: "#ffffff", a: "#17213d" };
let season = 0, playing = null;
function drawPitch() {
  const { width: w, height: h } = pitch, scale = Math.min(devicePixelRatio || 1, 2);
  pen.clearRect(0, 0, w, h);
  pen.strokeStyle = "rgb(255 255 255 / .55)";
  pen.lineWidth = 4 * scale;
  pen.beginPath();
  pen.moveTo(w / 2, 0); pen.lineTo(w / 2, h);
  pen.moveTo(w / 2 + h * 0.2, h / 2); pen.arc(w / 2, h / 2, h * 0.2, 0, 7);
  pen.rect(-9, h * 0.22, w * 0.12, h * 0.56); pen.rect(w * 0.88 + 9, h * 0.22, w * 0.12, h * 0.56);
  pen.stroke();
  for (const dot of dots) {
    if (dot.size < 0.02) continue;
    pen.fillStyle = COLORS[dot.kind];
    pen.beginPath();
    pen.arc(dot.x * w, dot.y * h, dot.size * dotRadius(), 0, 7);
    pen.fill();
  }
}
const dotRows = () => (pitch.width > pitch.height ? 14 : 26); // tall, narrow pitch on phones
const dotRadius = () => Math.min(pitch.height / dotRows() * 0.36, pitch.width / 3 / (200 / dotRows()) * 0.42);
function showSeason(n, instant) {
  season = +n;
  const s = SEASONS[season], total = s.h + s.d + s.a;
  seasonSlider.value = season;
  seasonSlider.setAttribute("aria-valuetext", s.s);
  $("#season-out").textContent = `${s.s}, ${s.g.toFixed(2)} goals a match`;
  for (const k of "hda") $(`#pct-${k}`).textContent = Math.round(100 * s[k] / total) + "%";
  pitch.setAttribute("aria-label", `${s.s}: ${s.h} home wins, ${s.d} draws, ${s.a} away wins`);
  const gapX = dotRadius() * 2.4 / pitch.width, rows = dotRows(), gapY = 1 / (rows + 1);
  const place = (column, i, count) => {
    const columns = Math.ceil(count / rows);
    return { x: (column + 0.5) / 3 + (Math.floor(i / rows) - (columns - 1) / 2) * gapX, y: (i % rows + 1) * gapY, size: 1 };
  };
  // Home fills from the front and away from the back, so only matches that changed hands travel
  const targets = dots.map((dot, i) => {
    const fromEnd = 379 - i;
    if (i < s.h) { dot.kind = "h"; return place(0, i, s.h); }
    if (fromEnd < s.a) { dot.kind = "a"; return place(2, fromEnd, s.a); }
    if (i - s.h < s.d) { dot.kind = "d"; return place(1, i - s.h, s.d); }
    return { x: 0.5, y: 0.5, size: 0 };
  });
  gsap.killTweensOf(dots);
  if (instant || calm) { dots.forEach((dot, i) => Object.assign(dot, targets[i])); drawPitch(); return; }
  gsap.to(dots, { x: (i) => targets[i].x, y: (i) => targets[i].y, size: (i) => targets[i].size, duration: 0.7, ease: "power3.out" });
  gsap.to({}, { duration: 0.75, onUpdate: drawPitch });
}
new ResizeObserver(() => {
  const scale = Math.min(devicePixelRatio || 1, 2);
  pitch.width = pitch.clientWidth * scale;
  pitch.height = pitch.clientHeight * scale;
  showSeason(season, true);
}).observe(pitch);
const playButton = $("#season-play");
function stopSeasons() { clearInterval(playing); playing = null; playButton.textContent = "Play 25 seasons"; }
playButton.addEventListener("click", () => {
  if (playing) return stopSeasons();
  playButton.textContent = "Pause";
  if (season === 24) showSeason(0);
  playing = setInterval(() => { showSeason(season + 1); if (season === 24) stopSeasons(); }, 800);
});
seasonSlider.addEventListener("input", () => { stopSeasons(); showSeason(seasonSlider.value); });

/* Game Analyzer: compare() from analytics.py, run on the demo's synthetic matches */
const MIN_MATCHES = 10, THRESHOLD_PP = 5, MAX_MATCHES = 40;
const winRate = (w, n) => n ? Math.floor((2000 * w + n) / (2 * n)) / 10 : null; // one decimal, halves up
const plural = (n) => `${n} completed match${n === 1 ? "" : "es"}`;
function compareWindows(cur, prev) {
  const tally = (o) => { const w = o.filter((x) => x === "win").length; return { w, n: o.length, rate: winRate(w, o.length) }; };
  const a = tally(cur), b = tally(prev);
  if (Math.min(a.n, b.n) < MIN_MATCHES) return { status: "insufficient", a, b,
    text: `Insufficient data: the latest 30 days hold ${plural(a.n)} and the 30 days before hold ${plural(b.n)}. Each window needs at least ${MIN_MATCHES}.` };
  const change = Math.round((a.rate - b.rate) * 10) / 10;
  const signed = `${change >= 0 ? "+" : ""}${change.toFixed(1)}`;
  return { status: change >= THRESHOLD_PP ? "improving" : change <= -THRESHOLD_PP ? "declining" : "stable", a, b, signed,
    text: `Your Valorant win rate is ${a.rate.toFixed(1)}% over ${plural(a.n)} in the latest 30 days. In the 30 days before, it was ${b.rate.toFixed(1)}% over ${plural(b.n)}. That is a change of ${signed} percentage points. The records do not show what caused it.` };
}
// Same counts as the demo (23 of 37, 17 of 35) in a fixed shuffled order.
function demoMatches(wins, n, seed) {
  const o = Array.from({ length: n }, (_, i) => i < wins ? "win" : "loss");
  for (let i = n - 1; i > 0; i--) { seed = (seed * 16807) % 2147483647; const k = seed % (i + 1); [o[i], o[k]] = [o[k], o[i]]; }
  return o;
}
const DEMO = [demoMatches(23, 37, 7), demoMatches(17, 35, 11)];
const gaBands = DEMO.map((o) => [...o]), gaFocus = [0, 0];
const STATUS_WORD = { improving: "Improving", declining: "Declining", stable: "Stable", insufficient: "Too few to tell" };
const stitchSVG = (kind) => `<svg class="ga-stitch${kind === "win" ? "" : " is-" + kind}" viewBox="0 0 16 17" aria-hidden="true"><path d="${kind === "missing" ? "M2 2h12v13H2z" : "M1 15 8 2l7 13z"}"/></svg>`;
const matchLabel = (i, r) => `Match ${i + 1}: ${r}. Flip to ${r === "win" ? "loss" : "win"}`;
function drawBand(i) {
  const weave = $$(".ga-weave")[i], o = gaBands[i];
  gaFocus[i] = Math.min(gaFocus[i], Math.max(0, o.length - 1));
  weave.innerHTML = o.map((r, k) => `<button type="button" data-i="${k}" tabindex="${k === gaFocus[i] ? 0 : -1}" aria-label="${matchLabel(k, r)}">${stitchSVG(r)}</button>`).join("")
    + `<span aria-hidden="true">${stitchSVG("missing")}</span>`.repeat(Math.max(0, MIN_MATCHES - o.length));
  const [less, more] = $$(".ga-edit button", weave.parentElement);
  less.disabled = !o.length; more.disabled = o.length >= MAX_MATCHES;
}
let gaLast = "";
function drawVerdict() {
  const v = compareWindows(gaBands[0], gaBands[1]), status = $(".ga-status");
  status.className = `ga-status is-${v.status}`;
  if (gaLast && gaLast !== v.status) { void status.offsetWidth; status.classList.add("slap"); }
  gaLast = v.status;
  $(".ga-word").textContent = STATUS_WORD[v.status];
  $(".ga-delta").textContent = v.signed ? `${v.signed} pp` : "";
  $(".ga-explain").textContent = v.text;
  [v.a, v.b].forEach((t, i) => {
    const [small, big] = $$(".ga-rate > *", $$(".ga-band")[i]);
    const pct = t.rate === null ? "none" : `${t.rate.toFixed(1)}%`;
    if (v.status === "insufficient") { small.textContent = `Win rate ${pct}`; big.textContent = t.n < MIN_MATCHES ? `${t.n} of ${MIN_MATCHES} matches` : `${t.n} matches`; }
    else { small.textContent = plural(t.n); big.textContent = pct; }
  });
  $(".ga-reset").disabled = gaBands.every((o, i) => o.join() === DEMO[i].join());
}
$$(".ga-band").forEach((band, i) => {
  const weave = $(".ga-weave", band);
  weave.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const k = +b.dataset.i, r = gaBands[i][k] = gaBands[i][k] === "win" ? "loss" : "win";
    $(".ga-stitch", b).classList.toggle("is-loss", r === "loss");
    b.setAttribute("aria-label", matchLabel(k, r));
    drawVerdict();
  });
  weave.addEventListener("keydown", (e) => {
    const n = gaBands[i].length, k = { ArrowRight: gaFocus[i] + 1, ArrowDown: gaFocus[i] + 1, ArrowLeft: gaFocus[i] - 1, ArrowUp: gaFocus[i] - 1, Home: 0, End: n - 1 }[e.key];
    if (k === undefined || !n) return;
    e.preventDefault();
    const buttons = $$("button", weave);
    buttons[gaFocus[i]].tabIndex = -1;
    gaFocus[i] = Math.max(0, Math.min(n - 1, k));
    buttons[gaFocus[i]].tabIndex = 0; buttons[gaFocus[i]].focus();
  });
  weave.addEventListener("focusin", (e) => { const b = e.target.closest("button"); if (b) gaFocus[i] = +b.dataset.i; });
  $$(".ga-edit button", band).forEach((btn) => btn.addEventListener("click", () => {
    if (+btn.dataset.step < 0) gaBands[i].pop(); else gaBands[i].push("win");
    drawBand(i); drawVerdict();
  }));
});
$(".ga-reset").addEventListener("click", () => { DEMO.forEach((o, i) => { gaBands[i] = [...o]; drawBand(i); }); drawVerdict(); });
gaBands.forEach((_, i) => drawBand(i)); drawVerdict();

/* Wall: flip a sticker over */
function flip(card, open) {
  const front = $(".flip-front", card), back = $(".flip-back", card);
  card.classList.toggle("is-open", open);
  front.setAttribute("aria-expanded", open);
  front.inert = open;
  back.inert = !open;
}
$$(".flip").forEach((card) => {
  $(".flip-front", card).addEventListener("click", () => { flip(card, true); $(".flip-close", card).focus({ preventScroll: true }); });
  const close = () => { flip(card, false); $(".flip-front", card).focus({ preventScroll: true }); };
  $(".flip-close", card).addEventListener("click", close);
  card.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
});

/* Skills: throwable */
Draggable.create("#pile li", { type: touch ? "x" : "x,y", bounds: "#skills", inertia: true, edgeResistance: 0.7, minimumMovement: 4 });

/* Navigation highlight */
$$("#projects, #about, #skills, #contact").forEach((section) => ScrollTrigger.create({
  trigger: section, start: "top 50%", end: "bottom 50%",
  onToggle: ({ isActive }) => { const a = $(`.nav-links a[href="#${section.id}"]`); isActive ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"); },
}));

/* Motion that only runs when the visitor is happy with motion */
const mm = gsap.matchMedia();
mm.add("(prefers-reduced-motion: no-preference)", () => {
  // Stickers get slapped into the album as it arrives
  const arrive = { trigger: "#album", start: "top 55%", once: true };
  gsap.from(".page-right .sticker", { scale: 1.7, rotation: "random(-35, 35)", autoAlpha: 0, duration: 0.5, ease: "back.out(1.4)", stagger: 0.07, clearProps: "opacity,visibility", scrollTrigger: { ...arrive } });
  gsap.from("#hero-foil", { y: "+=90", rotation: 12, scale: 1.12, duration: 1.1, ease: "expo.out", scrollTrigger: { ...arrive } });
  ScrollTrigger.batch(".flip", {
    start: "top 88%", once: true,
    onEnter: (cards) => gsap.from(cards, { scale: 1.35, rotation: "random(-14, 14)", duration: 0.5, ease: "back.out(1.6)", stagger: 0.07 }),
  });
  gsap.from(".pile li", { y: () => gsap.utils.random(-260, -90), rotation: "random(-50, 50)", duration: 1, ease: "bounce.out", stagger: { each: 0.025, from: "random" }, scrollTrigger: { trigger: "#pile", start: "top 78%", once: true } });
});
mm.add("(prefers-reduced-motion: no-preference) and (min-width: 1101px) and (min-height: 660px)", () => {
  // The engine arrives in pieces, then assembles itself
  const apart = { v: 1 };
  const pull = () => engines.big?.set({ explode: apart.v });
  ScrollTrigger.create({ trigger: "#turbofan", start: "top bottom", once: true, onEnter: pull });
  gsap.to(apart, { v: 0, duration: 1.4, ease: "power2.inOut", onUpdate: pull, scrollTrigger: { trigger: "#turbofan", start: "top 45%", once: true } });
  return () => engines.big?.set({ explode: 0 });
});
document.fonts.ready.then(() => ScrollTrigger.refresh());
if (location.hash) addEventListener("load", () => goTo(location.hash), { once: true });
