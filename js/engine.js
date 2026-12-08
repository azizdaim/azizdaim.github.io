// The 3D turbofan from github.com/azizdaim/predictive-maintenance-rul, adapted for this page.
// createEngine(root) draws into root and returns { set }, where set takes any of:
// wear (0 new, 1 failed), explode (0 together, 1 pulled apart), yaw, tilt.
import * as THREE from "./vendor/three.module.min.js";

const still = matchMedia("(prefers-reduced-motion: reduce)");

function studioLight(renderer) {
  const room = new THREE.Scene();
  room.background = new THREE.Color(0x3a4468);
  const panel = (x, y, z, w, h, color, power) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    room.add(m);
  };
  panel(0, 8, 2, 12, 5, 0xffffff, 7);
  panel(-8, 1, 5, 3, 9, 0x9fd8ff, 5);
  panel(8, 2, 4, 3, 8, 0xffd9a0, 5);
  panel(0, -7, 0, 12, 8, 0x3a6cff, 1.5);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const texture = pmrem.fromScene(room, 0.03).texture;
  pmrem.dispose();
  return texture;
}

export function createEngine(root) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  root.append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.environment = studioLight(renderer);
  const key = new THREE.DirectionalLight(0xffffff, 2);
  key.position.set(4, 7, 6);
  scene.add(key);
  const core = new THREE.PointLight(0xff7a2f, 6, 5, 2);
  scene.add(core);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

  const pivot = new THREE.Group();
  const engine = new THREE.Group();
  engine.rotation.z = Math.PI / 2; // built along Y, laid flat with the intake to the left
  pivot.add(engine);
  scene.add(pivot);

  const metal = (color, extra) => new THREE.MeshStandardMaterial({ color, metalness: 0.92, roughness: 0.26, ...extra });
  const v = (r, y) => new THREE.Vector2(r, y);
  const parts = []; // { group, away, spin }
  const part = (away, spin = 0) => {
    const group = new THREE.Group();
    engine.add(group);
    parts.push({ group, away, spin });
    return group;
  };

  // Cut open toward the viewer so the stages show
  const CUT = [Math.PI * 0.64, Math.PI * 1.3];
  const cowl = [v(1.26, 1.95), v(1.4, 1.86), v(1.48, 1.45), v(1.48, 0.35), v(1.36, -0.75), v(1.12, -1.25), v(1.04, -1.22), v(1.18, -0.55), v(1.25, 0.5), v(1.24, 1.55), v(1.22, 1.9), v(1.26, 1.95)];
  part(0.35).add(new THREE.Mesh(new THREE.LatheGeometry(new THREE.SplineCurve(cowl).getPoints(90), 128, ...CUT), new THREE.MeshStandardMaterial({ color: 0x0b3fd1, metalness: 0.35, roughness: 0.3, side: THREE.DoubleSide })));

  const fan = part(1.5, 1);
  fan.add(new THREE.Mesh(new THREE.LatheGeometry([v(0, 2.32), v(0.16, 2.2), v(0.3, 1.98), v(0.36, 1.82), v(0, 1.82)], 48), metal(0xd91f27, { metalness: 0.4 })));
  const blades = (group, y, inner, outer, width, count, pitch, material) => {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(outer - inner, width, 0.025), material, count);
    const d = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2, r = (inner + outer) / 2;
      d.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      d.rotation.set(0, -a, 0);
      d.rotateX(pitch);
      d.updateMatrix();
      mesh.setMatrixAt(i, d.matrix);
    }
    group.add(mesh);
  };
  blades(fan, 1.74, 0.34, 1.2, 0.36, 22, 0.65, metal(0xe4e9f2));

  const hot = [];
  const stages = (rows, color, away, count, heat = 0) => {
    const group = part(away, 1.7);
    const material = metal(color, heat ? { emissive: 0xff4a12, emissiveIntensity: heat } : {});
    if (heat) hot.push([material, heat]);
    for (const [y, r] of rows) {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.06, 32), material);
      disc.position.y = y;
      group.add(disc);
      blades(group, y, 0.26, r, 0.08, count, 0.5, material);
    }
  };
  stages([[1.45, 0.86], [1.3, 0.8], [1.15, 0.74]], 0xc6cfdd, 0.95, 34);
  stages([[0.95, 0.66], [0.82, 0.62], [0.69, 0.58], [0.56, 0.55], [0.43, 0.52]], 0xb0bccd, 0.4, 40);
  const burner = part(-0.15);
  const flame = new THREE.MeshStandardMaterial({ color: 0xf7c81e, emissive: 0xff6a1a, emissiveIntensity: 1.2, roughness: 0.5 });
  hot.push([flame, 1.2]);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.1, 24, 96), flame);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.08;
  burner.add(ring);
  stages([[-0.32, 0.6], [-0.44, 0.63]], 0xa08a78, -0.6, 44, 0.3);
  stages([[-0.6, 0.7], [-0.73, 0.76], [-0.86, 0.82]], 0x9aa4b4, -1.05, 46, 0.12);
  part(-1.5).add(new THREE.Mesh(new THREE.LatheGeometry([v(0.42, -0.95), v(0.36, -1.35), v(0.16, -1.75), v(0, -1.86)], 48), metal(0xc0c8d4)));
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3, 24), metal(0x77839a));
  shaft.position.y = 0.35;
  engine.add(shaft);

  const state = { wear: 0, explode: 0, yaw: 0.5, tilt: 0.2 };
  const eased = { ...state };

  function resize() {
    const w = root.clientWidth, h = root.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Back away far enough for the whole engine to fit a narrow frame
    camera.position.set(0, 0, Math.max(6.9, 9.2 / camera.aspect));
    camera.updateProjectionMatrix();
    draw(0);
  }

  function draw(dt) {
    for (const k in state) eased[k] += (state[k] - eased[k]) * (dt ? 1 - Math.exp(-dt * 7) : 1);
    const t = performance.now() / 1000;
    const shake = still.matches ? 0 : Math.max(0, eased.wear - 0.72) * 0.07;
    pivot.rotation.set(eased.tilt, eased.yaw, 0);
    pivot.position.set(0.3 + Math.sin(t * 61) * shake, Math.sin(t * 47) * shake, -eased.explode * 5);
    for (const p of parts) {
      p.group.position.y = p.away * eased.explode;
      if (!still.matches) p.group.rotation.y += dt * p.spin * 2.6 * (1 - eased.wear * 0.4);
    }
    for (const [m, base] of hot) m.emissiveIntensity = base * (0.7 + eased.wear * 4.5);
    core.intensity = 4 + eased.wear * 26;
    renderer.render(scene, camera);
  }

  let visible = false, last = 0;
  function loop(now) {
    if (!visible) return;
    draw(Math.min((now - last) / 1000, 0.05) || 0.016);
    last = now;
    requestAnimationFrame(loop);
  }
  new ResizeObserver(resize).observe(root);
  new IntersectionObserver(([entry]) => {
    const was = visible;
    visible = entry.isIntersecting;
    if (visible && !was) { last = performance.now(); requestAnimationFrame(loop); }
  }).observe(root);
  resize();
  return { state, set: (next) => Object.assign(state, next) };
}
