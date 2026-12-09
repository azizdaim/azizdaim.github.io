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
import("./swarm.js")
  .then(({ createSwarm }) => createSwarm($("#swarm"), { lines: ["ABDULAZIZ", "ABDULDAIM"], nodes: CITY_NODES, pipes: CITY_PIPES }))
  .then(({ state }) => {
    landing.classList.add("has-swarm");
    if (calm) return;
    gsap.from(state, { intro: 1, duration: 2.6, ease: "power2.out" });
    gsap.from(".intro .tagline, .intro .actions", { y: 40, autoAlpha: 0, duration: 0.9, ease: "expo.out", stagger: 0.12, delay: 1.5 });
    const story = gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: landing, start: "top top", end: "bottom bottom", scrub: 0.7 } });
    story.to(".intro", { yPercent: -18, autoAlpha: 0, duration: 0.35 }, 0.15);
    [["engine", "#0a1a3f"], ["water", "#f7c81e"], ["ball", "#0f7a41"]].forEach(([key, color], i) => {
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
import("./engine.js").then(({ createEngine }) => {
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
let stuck = 12;
function stick(sticker, then) {
  const first = !sticker.classList.contains("is-stuck");
  if (first) {
    sticker.classList.add("is-stuck");
    $("#tally").textContent = ++stuck;
  }
  gsap.timeline({ onComplete: then })
    .to(sticker, { x: 0, y: 0, rotation: 0, scale: 1.07, duration: calm ? 0 : 0.28, ease: "power3.out" })
    .to(sticker, { scale: 1, duration: calm ? 0 : 0.5, ease: "back.out(3)" });
  if (first && !calm) gsap.fromTo(sticker.parentElement, { borderColor: "#fff" }, { borderColor: "#f7c81e", duration: 1.2 });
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
// The wheel wears the engine only while the cursor is on it, and goes back to the page at either end of its life
let flight = 1; // unrounded, so small trackpad steps add up
stage.addEventListener("wheel", (e) => {
  const { top, bottom, height } = stage.getBoundingClientRect();
  const inView = Math.min(bottom, innerHeight) - Math.max(top, 0) > height * 0.75;
  const last = ENGINES[engineId].life.length;
  // Not cancelable means the page is already mid-scroll, so let it pass
  if (!inView || !e.cancelable || e.ctrlKey || !e.deltaY || cycle === (e.deltaY > 0 ? last : 1)) return;
  e.preventDefault();
  if (Math.round(flight) !== cycle) flight = cycle;
  const pixels = e.deltaY * (e.deltaMode ? 16 : 1); // Firefox can report lines
  flight = gsap.utils.clamp(1, last, flight + pixels / 1500 * last);
  showCycle(flight);
}, { passive: false });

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
  const fill = { reservoir: "#0b3fd1", junction: "#fff", district: "#fff" }[n.kind];
  const level = n.kind === "district" ? `<clipPath id="clip-${id}"><circle cx="${x}" cy="${y}" r="${r - 4}"/></clipPath><rect id="level-${id}" clip-path="url(#clip-${id})" x="${x - r}" y="${y - r}" width="${r * 2}" height="${r * 2}" fill="${n.critical ? "#ff8d86" : "#7fe0ff"}"/><text class="pct" id="pct-${id}" x="${x}" y="${y + 10}"></text>` : "";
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
const COLORS = { h: "#f7c81e", d: "#ffffff", a: "#0a1a3f" };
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

/* Weather: same Open-Meteo requests and wording as weather_service.py */
const WEATHER = { 0: "Clear sky", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast", 45: "Fog", 48: "Fog", 51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle", 61: "Light rain", 63: "Rain", 65: "Heavy rain", 71: "Light snow", 73: "Snow", 75: "Heavy snow", 80: "Light rain showers", 81: "Rain showers", 82: "Heavy rain showers", 95: "Thunderstorm", 96: "Thunderstorm with hail", 99: "Thunderstorm with heavy hail" };
const SUN = '<circle cx="20" cy="20" r="10" fill="#f7c81e"/><path d="M20 1v5M20 34v5M1 20h5M34 20h5M6.500 6.500l3.500 3.500M30 30l3.500 3.500M6.500 33.500l3.500-3.500M30 10l3.500-3.500"/>';
const CLOUD = '<path d="M11 29a7 7 0 0 1 0-14 10 10 0 0 1 19-2 8 8 0 0 1 1 16z" fill="#fff"/>';
function skyIcon(code) {
  const art = code <= 1 ? SUN : code === 2 ? `<g transform="translate(13 -7) scale(.75)">${SUN}</g>${CLOUD}` : code < 50 ? CLOUD : CLOUD + (code >= 71 && code <= 75 ? '<path d="M12 36h.1M21 36h.1M30 36h.1"/>' : code >= 95 ? '<path d="m22 27-5 7h6l-4 6"/>' : '<path d="m13 33-2 6M22 33l-2 6M31 33l-2 6"/>');
  return `<svg class="sky-icon" viewBox="0 0 40 40" fill="none" stroke="#0a1a3f" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${art}</svg>`;
}
const getJSON = async (url, params) => {
  const response = await fetch(`${url}?${new URLSearchParams(params)}`, { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
};
let weatherRequest = 0;
async function showWeather(name) {
  const box = $("#weather-result"), request = ++weatherRequest;
  const say = (text) => { const p = document.createElement("p"); p.textContent = text; box.replaceChildren(p); };
  say(`Loading ${name}…`);
  try {
    const place = (await getJSON("https://geocoding-api.open-meteo.com/v1/search", { name, count: 1, language: "en", format: "json" })).results?.[0];
    if (request !== weatherRequest) return;
    if (!place) return say(`I couldn't find "${name}". Check the spelling or try a bigger city nearby.`);
    const { current: now, daily } = await getJSON("https://api.open-meteo.com/v1/forecast", {
      latitude: place.latitude, longitude: place.longitude, forecast_days: 5, timezone: "auto",
      current: "temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,wind_speed_10m,weather_code",
      daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
    });
    if (request !== weatherRequest) return;
    const r = Math.round;
    box.innerHTML = `<div class="weather-now"><b>${r(now.temperature_2m)}°</b><p><span data-place></span><br>${WEATHER[now.weather_code] ?? "Unknown weather"}, feels like ${r(now.apparent_temperature)}°<br>Humidity ${r(now.relative_humidity_2m)}%, wind ${r(now.wind_speed_10m)} km/h</p></div>
      <ol class="days">${daily.time.map((day, i) => `<li>${skyIcon(daily.weather_code[i])}<b>${new Date(day + "T12:00").toLocaleDateString("en", { weekday: "short" })}</b>${r(daily.temperature_2m_max[i])}° / ${r(daily.temperature_2m_min[i])}°<br>Rain ${r(daily.precipitation_probability_max[i] ?? 0)}%</li>`).join("")}</ol>`;
    $("[data-place]", box).textContent = [place.name, place.country].filter(Boolean).join(", "); // text, not HTML: it comes from outside
  } catch (error) {
    if (request === weatherRequest) say("The weather service didn't answer. Check your connection and try again.");
  }
}
$("#weather-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = $("#city-name").value.trim();
  if (name) showWeather(name);
});
ScrollTrigger.create({ trigger: "#weather", start: "top 150%", once: true, onEnter: () => showWeather("Jeddah") });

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
