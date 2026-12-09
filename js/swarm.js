// The landing scene: 2,600 stickers that spell the name, then become each big project.
// createSwarm(root, { lines, nodes, pipes }) draws into root and returns { state }.
// state.stage: 0 name, 1 jet engine, 2 water network, 3 football, 4 burst past the camera.
// state.intro: 1 scattered, 0 settled. Between whole numbers the stickers are in flight.
import * as THREE from "./vendor/three.module.min.js";

const COUNT = 2600, CAMERA_Z = 10, FOV = 35;
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const rand = (a = 1, b = 0) => b + Math.random() * (a - b);
const pickOne = (list) => list[Math.floor(Math.random() * list.length)];
const rgb = (hex) => [(hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
const [COBALT, YELLOW, RED, NAVY, SKY, WHITE, STEEL] = [0x4d70bd, 0xe8cd88, 0xc4544b, 0x17213d, 0xb0d6e3, 0xffffff, 0xc9d4e8].map(rgb);

/* Sticker artwork: the page's own SVG art, drawn once into a 4 by 4 sheet */
async function stickerSheet() {
  const sheet = document.createElement("canvas"), W = 256, H = 312;
  sheet.width = W * 4;
  sheet.height = H * 4;
  const pen = sheet.getContext("2d");
  pen.fillStyle = "#fff";
  pen.fillRect(0, 0, sheet.width, sheet.height);
  const art = [...document.querySelectorAll('.sprite symbol[id^="art-"]')];
  await Promise.all(Array.from({ length: 16 }, async (_, i) => {
    const symbol = art[i % art.length], image = new Image();
    image.src = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${symbol.getAttribute("viewBox")}" width="200" height="220">${symbol.innerHTML}</svg>`);
    await image.decode();
    pen.drawImage(image, (i % 4) * W + 20, Math.floor(i / 4) * H + 20, W - 40, H - 40);
  }));
  const texture = new THREE.CanvasTexture(sheet);
  texture.anisotropy = 4;
  return texture;
}

/* Shapes. Each returns COUNT entries of { p: position, n: facing, c: colour, spin, flow } */
// tall stretches the letters, so the name fills a phone screen as well as a wide one
function nameShape(lines, tall) {
  const board = document.createElement("canvas"), pen = board.getContext("2d", { willReadFrequently: true });
  const style = () => { pen.font = '200px "Bowlby One"'; pen.letterSpacing = "9px"; };
  style();
  const width = Math.max(...lines.map((l) => pen.measureText(l).width)), lineHeight = 178 * tall;
  board.width = Math.ceil(width) + 8;
  board.height = lineHeight * lines.length + 20;
  style();
  lines.forEach((line, i) => {
    // Stretch each word to the same width so the two lines make one block
    pen.setTransform(width / pen.measureText(line).width, 0, 0, tall, 4, 0);
    pen.fillText(line, 0, (lineHeight * (i + 1)) / tall - 14);
  });
  const { data } = pen.getImageData(0, 0, board.width, board.height);
  const inked = (x, y) => data[(Math.round(y) * board.width + Math.round(x)) * 4 + 3] > 128;
  const grid = (gap) => {
    const points = [];
    for (let row = 0, y = gap / 2; y < board.height - 1; y += gap * 0.9, row++)
      for (let x = row % 2 ? gap : gap / 2; x < board.width - 1; x += gap) if (inked(x, y) && inked(Math.max(0, x - gap * 0.3), y) && inked(Math.min(board.width - 1, x + gap * 0.3), y) && inked(x, Math.min(board.height - 1, y + gap * 0.4))) points.push([x, y]);
    return points;
  };
  let gap = 8;
  while (grid(gap).length > COUNT) gap += 0.15;
  const points = grid(gap);
  return {
    gap: gap / board.width,
    height: board.height / board.width,
    list: Array.from({ length: COUNT }, (_, i) => {
      const [x, y] = points[i] ?? pickOne(points);
      return { p: [x / board.width - 0.5, (board.height / 2 - y) / board.width, i < points.length ? rand(0.006) : -0.01], n: [0, 0, 1] };
    }),
  };
}

function engineShape() {
  const ring = (x, r, n, c, spin = 0) => { const a = rand(Math.PI * 2); return { p: [x, Math.cos(a) * r, Math.sin(a) * r], n: n === "out" ? [0, Math.cos(a), Math.sin(a)] : [-1, Math.cos(a) * 0.5, Math.sin(a) * 0.5], c, spin }; };
  const bladed = (x, inner, outer, count, c, spin) => {
    const a = Math.floor(rand(count)) / count * Math.PI * 2, r = Math.sqrt(rand(outer ** 2, inner ** 2));
    return { p: [x + (r - inner) * 0.08, Math.cos(a) * r, Math.sin(a) * r], n: [-1, Math.sin(a) * 0.6, -Math.cos(a) * 0.6], c, spin };
  };
  return Array.from({ length: COUNT }, (_, i) => {
    const k = i / COUNT;
    if (k < 0.4) { // cowl, cut open toward the viewer
      const x = rand(1.3, -1.9), a = rand(Math.PI * 1.72, Math.PI * 0.62), r = 1.5 - 0.1 * Math.max(0, -x - 1.4) - 0.24 * Math.max(0, x) ** 1.5;
      return { p: [x, Math.cos(a) * r, Math.sin(a) * r], n: [0, Math.cos(a), Math.sin(a)], c: COBALT, spin: 0 };
    }
    if (k < 0.56) return bladed(-1.6, 0.35, 1.32, 16, WHITE, 1);
    if (k < 0.6) { const x = rand(0.65); return ring(-2.35 + x, 0.04 + x * 0.5, "out", RED, 1); }
    if (k < 0.78) { const s = Math.floor(rand(5)); return bladed(-1.15 + s * 0.24, 0.2, 0.92 - s * 0.08, 18, STEEL, 1.6); }
    if (k < 0.86) return ring(0.2 + rand(0.1, -0.1), 0.62 + rand(0.07, -0.07), "out", YELLOW);
    if (k < 0.96) { const s = Math.floor(rand(3)); return bladed(0.55 + s * 0.25, 0.2, 0.68 + s * 0.1, 18, RED, 1.6); }
    const x = rand(0.95);
    return ring(1.25 + x, 0.42 * (1 - x), "out", STEEL);
  });
}

function waterShape(nodes, pipes) {
  const at = (id) => [(nodes[id].x - 48) / 22, (nodes[id].y - 48) / 24];
  const ids = Object.keys(nodes), size = { reservoir: 0.42, junction: 0.16, district: 0.27 };
  const lengths = pipes.map(([a, b]) => Math.hypot(at(a)[0] - at(b)[0], at(a)[1] - at(b)[1]));
  const total = lengths.reduce((a, b) => a + b);
  return Array.from({ length: COUNT }, (_, i) => {
    if (i < COUNT * 0.5) { // balls for the reservoirs, junctions and districts
      const id = ids[i % ids.length], node = nodes[id], [x, y] = at(id), r = size[node.kind];
      const z = rand(1, -1), a = rand(Math.PI * 2), s = Math.sqrt(1 - z * z), n = [Math.cos(a) * s, Math.sin(a) * s, z];
      return { p: [x + n[0] * r, y + n[1] * r, n[2] * r], n, c: node.critical ? RED : node.kind === "reservoir" ? COBALT : WHITE };
    }
    let pick = rand(total), k = 0;
    while (pick > lengths[k]) pick -= lengths[k++];
    const [a, b] = pipes[k].slice(0, 2).map(at), t = pick / lengths[k], turn = rand(Math.PI * 2);
    const along = [(b[0] - a[0]) / lengths[k], (b[1] - a[1]) / lengths[k]], n = [-along[1] * Math.cos(turn), along[0] * Math.cos(turn), Math.sin(turn)];
    return { p: [a[0] + (b[0] - a[0]) * t + n[0] * 0.055, a[1] + (b[1] - a[1]) * t + n[1] * 0.055, n[2] * 0.055], n, c: NAVY, flow: pick + 0.01 };
  });
}

function ballShape() {
  const g = (1 + Math.sqrt(5)) / 2, patches = [];
  for (const a of [-1, 1]) for (const b of [-g, g]) patches.push([0, a, b], [a, b, 0], [b, 0, a]);
  patches.forEach((v) => { const l = Math.hypot(...v); v.forEach((_, i) => { v[i] /= l; }); });
  return Array.from({ length: COUNT }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / COUNT, r = Math.sqrt(1 - y * y), a = i * Math.PI * (3 - Math.sqrt(5));
    const n = [Math.cos(a) * r, y, Math.sin(a) * r];
    const near = Math.max(...patches.map((v) => v[0] * n[0] + v[1] * n[1] + v[2] * n[2]));
    return { p: n.map((v) => v * 2), n, c: near > 0.925 ? NAVY : WHITE };
  });
}

const vertexShader = `
attribute vec3 p0, p1, p2, p3, p4, n1, n2, n3, c1, c2, c3;
attribute vec4 seed;   // random, random, artwork number, spin
attribute float flow;  // distance along a pipe, 0 when not on one
uniform float stage, intro, time, waveAge, reach, sizes[5];
uniform vec3 pointer, wave;
uniform mat4 places[4];
varying vec2 vUv;
varying vec3 vNormal, vTint, vView;
varying float vArt, vTintAmount, vShine;

vec3 place(int i, vec3 p) { return i == 0 ? (places[0] * vec4(p, 1.)).xyz : i == 1 ? (places[1] * vec4(p, 1.)).xyz : i == 2 ? (places[2] * vec4(p, 1.)).xyz : (places[3] * vec4(p, 1.)).xyz; }
vec3 spun(vec3 p) { float a = time * seed.w * 1.4, c = cos(a), s = sin(a); return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z); }
vec3 shape(int i) { return i == 0 ? place(0, p0) : i == 1 ? place(1, spun(p1)) : i == 2 ? place(2, p2) : i == 3 ? place(3, p3) : p4; }
vec3 facing(int i) {
  if (i == 1) return normalize(mat3(places[1]) * spun(n1));
  if (i == 2) return normalize(mat3(places[2]) * n2);
  if (i == 3) return normalize(mat3(places[3]) * n3);
  return vec3(0., 0., 1.);
}
vec3 tint(int i) {
  if (i == 1) return c1;
  if (i == 0) return seed.y > .86 ? vec3(1.) : vec3(.96, .8, .4);
  if (i == 2) return flow > 0. && sin(flow * 14. - time * 5.) > 0. ? vec3(.69, .84, .89) : c2;
  return i == 3 ? c3 : vec3(1.);
}
float tinted(int i) { return i == 4 ? 0. : i == 0 ? 1.06 : 1.; }

void main() {
  int from = int(min(floor(stage), 3.)), to = from + 1;
  float t = clamp((stage - float(from)) * 1.7 - seed.x * .7, 0., 1.);
  float e = t * t * (3. - 2. * t), flight = sin(t * 3.14159);
  vec3 centre = mix(shape(from), shape(to), e);
  vec3 n = normalize(mix(facing(from), facing(to), e) + vec3(0., 0., .001));
  float size = mix(sizes[from], sizes[to], e);
  vTint = mix(tint(from), tint(to), e);
  vTintAmount = mix(tinted(from), tinted(to), e);

  // In flight: swirl out and tumble
  float angle = seed.y * 6.2832 + t * 2.5;
  if (to < 4) centre += flight * vec3(cos(angle) * 1.7, sin(angle) * 1.2, (seed.x - .3) * 3.2);

  // Opening: every sticker flies in from behind the camera
  float arrive = clamp(intro * 1.6 - seed.x * .6, 0., 1.);
  arrive *= arrive;
  centre = mix(centre, vec3(cos(seed.y * 6.2832) * 9., sin(seed.y * 6.2832) * 6., 4. + seed.x * 9.), arrive);

  // The pointer pushes stickers up and away
  vec2 away = centre.xy - pointer.xy;
  float push = pointer.z * exp(-dot(away, away) / (reach * reach));
  centre += vec3(normalize(away + .0001) * .7, 1.3 + seed.x) * reach * push;

  // A click sends a ring through them that flips each one over
  float ring = length(centre.xy - wave.xy) - waveAge * 7.;
  float lap = waveAge < 0. ? 0. : smoothstep(.0, 1.6, -ring);
  centre.z += lap * (1. - lap) * 2.4;

  float roll = (seed.y - .5) * .55 + push * (seed.x - .5) * 4.;
  float flip = 6.2832 * (t * (1. + floor(seed.y * 2.)) + lap + arrive * 2.) + push * 1.1;
  vec3 q = vec3(position.xy * vec2(1., 1.22), 0.);
  q.z = (q.x * q.x - .08) * (.22 + flight * .9 + push);
  q.xy = mat2(cos(roll), sin(roll), -sin(roll), cos(roll)) * q.xy;
  vec3 m = vec3(0., -sin(flip), cos(flip));
  q = vec3(q.x, cos(flip) * q.y - sin(flip) * q.z, sin(flip) * q.y + cos(flip) * q.z);

  vec3 side = normalize(cross(abs(n.y) > .98 ? vec3(0., 0., 1.) : vec3(0., 1., 0.), n));
  mat3 turn = mat3(side, cross(n, side), n);
  vNormal = turn * m;
  vec3 world = centre + turn * q * size;
  vView = cameraPosition - world;
  vArt = seed.z;
  vShine = seed.x;
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
}`;

const fragmentShader = `
uniform sampler2D sheet;
varying vec2 vUv;
varying vec3 vNormal, vTint, vView;
varying float vArt, vTintAmount, vShine;
void main() {
  vec2 edge = abs(vUv - .5) * vec2(1., 1.22) - (vec2(.5, .61) - .07);
  if (length(max(edge, 0.)) > .07) discard;
  vec2 cell = vec2(mod(vArt, 4.), 3. - floor(vArt / 4.));
  vec3 art = texture2D(sheet, (cell + vUv) / 4.).rgb;
  vec3 n = normalize(vNormal), view = normalize(vView);
  if (!gl_FrontFacing) n = -n; // printed on both sides
  float light = dot(art, vec3(.3, .6, .1));
  bool border = max(edge.x, edge.y) > -.02;
  vec3 colour = mix(art, border ? mix(vTint, vec3(1.), .35) : vTint * (.88 + light * .2), vTintAmount * .86);
  float facing = max(dot(n, normalize(vec3(-.35, .7, .8))), 0.);
  colour *= .74 + .3 * facing;
  // Foil: colour slides across the sheet as the angle changes
  float slide = dot(n, view) * 5. + vUv.x * .8 + vUv.y * .5 + vShine * 3.;
  vec3 foil = .5 + .5 * cos(6.2832 * (slide * .5 + vec3(0., .33, .67)));
  float gloss = pow(max(dot(reflect(-normalize(vec3(-.35, .7, .8)), n), view), 0.), 18.);
  colour = mix(colour, foil, gloss * .42);
  gl_FragColor = vec4(colour, 1.);
}`;

export async function createSwarm(root, { lines, nodes, pipes }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  const [sheet] = await Promise.all([stickerSheet(), document.fonts.load('200px "Bowlby One"', lines.join(""))]);

  // shortcut: measured once, so turning a phone keeps the first letter shape; rebuild p0 on resize if that matters
  const name = nameShape(lines, Math.min(3, Math.max(1.3, (root.clientHeight / root.clientWidth) * 2.1)));
  const burst = Array.from({ length: COUNT }, () => { const a = rand(Math.PI * 2), r = rand(7, 1.5); return { p: [Math.cos(a) * r, Math.sin(a) * r, rand(20, CAMERA_Z + 1)] }; });
  const shapes = [name.list, engineShape(), waterShape(nodes, pipes), ballShape(), burst];
  const geometry = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1, 8, 2));
  geometry.instanceCount = COUNT;
  geometry.deleteAttribute("normal");
  const attribute = (label, width, read) => geometry.setAttribute(label, new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: COUNT }, (_, i) => read(i)).flat()), width));
  shapes.forEach((shape, s) => {
    attribute(`p${s}`, 3, (i) => shape[i].p);
    if (s > 0 && s < 4) {
      attribute(`n${s}`, 3, (i) => shape[i].n);
      attribute(`c${s}`, 3, (i) => shape[i].c);
    }
  });
  attribute("seed", 4, (i) => [Math.random(), Math.random(), Math.floor(Math.random() * 16), shapes[1][i].spin ?? 0]);
  attribute("flow", 1, (i) => shapes[2][i].flow ?? 0);

  const places = Array.from({ length: 4 }, () => new THREE.Matrix4());
  const uniforms = {
    sheet: { value: sheet }, stage: { value: 0 }, intro: { value: 0 }, time: { value: 0 }, waveAge: { value: -1 }, reach: { value: 0.5 },
    sizes: { value: [0, 0, 0, 0, 0.5] }, pointer: { value: new THREE.Vector3(99, 99, 0) }, wave: { value: new THREE.Vector3() }, places: { value: places },
  };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, side: THREE.DoubleSide }));
  mesh.frustumCulled = false;
  const scene = new THREE.Scene().add(mesh);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
  camera.position.z = CAMERA_Z;
  root.append(renderer.domElement);

  const state = { stage: 0, intro: 0 };
  const aim = { x: 0, y: 0, on: 0 }, lean = { x: 0, y: 0 };
  const view = { w: 1, h: 1 };
  const dummy = new THREE.Object3D();
  const put = (i, x, y, scale, rx, ry, rz = 0) => {
    dummy.position.set(x, y, 0);
    dummy.rotation.set(rx, ry, rz);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    places[i].copy(dummy.matrix);
  };

  function draw(dt) {
    const u = uniforms, wide = view.w > view.h, t = u.time.value += dt;
    u.stage.value = state.stage;
    u.intro.value = state.intro;
    if (u.waveAge.value >= 0) u.waveAge.value = u.waveAge.value > 3 ? -1 : u.waveAge.value + dt;
    const ease = 1 - Math.exp(-dt * 8);
    lean.x += (aim.x - lean.x) * ease;
    lean.y += (aim.y - lean.y) * ease;
    u.pointer.value.x = lean.x * view.w / 2;
    u.pointer.value.y = lean.y * view.h / 2;
    u.pointer.value.z += (aim.on * (1 - state.intro) - u.pointer.value.z) * ease;

    // Wide screens keep the words on the left and the object on the right; tall screens stack them
    const x = wide ? view.w * 0.2 : 0, y = wide ? -0.15 : view.h * 0.13;
    const fit = (w, h) => Math.min((wide ? view.w * 0.56 : view.w * 0.94) / w, (wide ? view.h * 0.78 : view.h * 0.5) / h);
    const nameWidth = Math.min(view.w * 0.93, view.h * 0.62 / name.height);
    put(0, 0, view.h * 0.05, nameWidth, -lean.y * 0.1, lean.x * 0.14);
    put(1, x, y, fit(4.6, 3.3), 0.22 - lean.y * 0.25, 0.5 + Math.sin(t * 0.35) * 0.16 + lean.x * 0.35);
    put(2, x, y, fit(4.2, 4.1), -0.42 - lean.y * 0.2, -0.28 + Math.sin(t * 0.4) * 0.14 + lean.x * 0.3);
    put(3, x, y, fit(4.3, 4.3), 0.3 - lean.y * 0.3, t * 0.45 + lean.x * 0.5, 0.2);
    u.sizes.value = [nameWidth * name.gap * 1.28, fit(4.6, 3.3) * 0.135, fit(4.2, 4.1) * 0.115, fit(4.3, 4.3) * 0.165, 0.4];
    renderer.render(scene, camera);
  }

  function resize() {
    const w = root.clientWidth, h = root.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    view.h = 2 * CAMERA_Z * Math.tan((FOV / 2) * Math.PI / 180);
    view.w = view.h * camera.aspect;
    uniforms.reach.value = Math.min(view.w, view.h) * 0.085;
    draw(0);
  }
  new ResizeObserver(resize).observe(root);
  resize();
  if (still) return { state };

  const track = (e) => {
    const box = root.getBoundingClientRect();
    aim.x = ((e.clientX - box.left) / box.width) * 2 - 1;
    aim.y = 1 - ((e.clientY - box.top) / box.height) * 2;
  };
  const area = root.parentElement;
  area.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") { track(e); aim.on = 1; } });
  area.addEventListener("pointerleave", () => { aim.on = 0; });
  area.addEventListener("click", (e) => {
    if (e.target.closest("a")) return;
    track(e);
    uniforms.wave.value.set(aim.x * view.w / 2, aim.y * view.h / 2, 0);
    uniforms.waveAge.value = 0;
  });

  let visible = false, last = 0;
  const loop = (now) => {
    if (!visible) return;
    if (state.stage < 4) draw(Math.min((now - last) / 1000, 0.05));
    last = now;
    requestAnimationFrame(loop);
  };
  new IntersectionObserver(([entry]) => {
    const was = visible;
    visible = entry.isIntersecting;
    if (visible && !was) { last = performance.now(); requestAnimationFrame(loop); }
  }).observe(root);
  return { state };
}
