// Browser port of github.com/azizdaim/AquaGrid-AI (aquagrid/model.py and agents.py).
// One entry point: runCity(). tests/aquagrid.test.js checks it against the Python engine's numbers.
const CITY_NODES = {
  R_N: { label: "North Reservoir", kind: "reservoir", x: 9, y: 82, supply: 770 },
  R_S: { label: "South Reservoir", kind: "reservoir", x: 10, y: 18, supply: 550 },
  J_W: { label: "West Junction", kind: "junction", x: 35, y: 80 },
  J_C: { label: "Central Junction", kind: "junction", x: 45, y: 48 },
  J_E: { label: "East Junction", kind: "junction", x: 35, y: 15 },
  D_W: { label: "West", kind: "district", x: 74, y: 91, demand: 170, priority: 2 },
  D_H: { label: "Hospital", kind: "district", x: 85, y: 73, demand: 180, priority: 10, critical: true },
  D_C: { label: "Central", kind: "district", x: 84, y: 55, demand: 230, priority: 4 },
  D_U: { label: "University", kind: "district", x: 83, y: 40, demand: 150, priority: 5 },
  D_E: { label: "East", kind: "district", x: 82, y: 21, demand: 200, priority: 3 },
  D_I: { label: "Industrial", kind: "district", x: 70, y: 5, demand: 170, priority: 1 },
};
// [from, to, capacity, cost]
const CITY_PIPES = [
  ["R_N", "J_C", 650, 2], ["R_N", "J_W", 280, 1], ["R_S", "J_E", 520, 2], ["R_S", "J_C", 300, 3],
  ["J_C", "J_W", 230, 2], ["J_C", "J_E", 300, 2], ["J_W", "J_E", 120, 5], ["J_W", "D_W", 220, 1],
  ["J_C", "D_H", 240, 1], ["J_E", "D_H", 110, 4], ["J_C", "D_C", 270, 1], ["J_W", "D_C", 120, 3],
  ["J_C", "D_U", 210, 2], ["J_E", "D_U", 120, 4], ["J_E", "D_E", 280, 1], ["J_E", "D_I", 270, 2],
];
const HOSPITAL_MAIN = 8;

// broken: indexes into CITY_PIPES. Returns coverage per district and signed flow per pipe.
function runCity({ broken = [], supply = 1, demand = 1 } = {}) {
  const CHUNK = 20;
  const dist = (a, b) => Math.hypot(CITY_NODES[a].x - CITY_NODES[b].x, CITY_NODES[a].y - CITY_NODES[b].y);
  const pipes = CITY_PIPES.map(([a, b, capacity, cost], i) =>
    ({ a, b, cost, left: broken.includes(i) ? 0 : capacity, flow: 0 }));
  const perDistance = Math.min(...pipes.map((p) => p.cost / dist(p.a, p.b)));

  function route(start, goal) {
    const queue = [[dist(start, goal) * perDistance, 0, start]];
    const best = { [start]: 0 };
    const cameBy = {};
    while (queue.length) {
      queue.sort((m, n) => m[0] - n[0] || m[1] - n[1] || (m[2] < n[2] ? -1 : 1));
      const [, cost, at] = queue.shift();
      if (cost > best[at] + 1e-9) continue;
      if (at === goal) {
        const steps = [];
        for (let n = goal; n !== start; n = cameBy[n].from) steps.unshift(cameBy[n]);
        return { cost, steps, capacity: Math.min(...steps.map((s) => s.pipe.left)) };
      }
      for (const pipe of pipes) {
        if (pipe.left <= 0 || (pipe.a !== at && pipe.b !== at)) continue;
        const next = pipe.a === at ? pipe.b : pipe.a;
        const nextCost = cost + pipe.cost;
        if (nextCost < (best[next] ?? Infinity) - 1e-9) {
          best[next] = nextCost;
          cameBy[next] = { from: at, pipe };
          queue.push([nextCost + dist(next, goal) * perDistance, nextCost, next]);
        }
      }
    }
    return null;
  }

  // Python rounds halves to the even number, and 770 * 0.65 is exactly 500.5
  const pyRound = (n) => (n % 1 === 0.5 ? 2 * Math.round(n / 2) : Math.round(n));
  const ids = Object.keys(CITY_NODES);
  const tanks = ids.filter((id) => CITY_NODES[id].kind === "reservoir")
    .map((id) => ({ id, left: pyRound(CITY_NODES[id].supply * supply) }));
  const districts = ids.filter((id) => CITY_NODES[id].kind === "district")
    .map((id) => ({ id, ...CITY_NODES[id], demand: pyRound(CITY_NODES[id].demand * demand), got: 0 }));

  function allocate(district) {
    const need = district.demand - district.got;
    if (need <= 0) return false;
    let pick = null;
    for (const tank of tanks) {
      if (tank.left <= 0) continue;
      const found = route(tank.id, district.id);
      if (!found) continue;
      const capacity = Math.min(tank.left, found.capacity);
      if (!pick || found.cost < pick.cost || (found.cost === pick.cost && capacity > pick.capacity)) {
        pick = { ...found, capacity, tank };
      }
    }
    if (!pick) return false;
    const volume = Math.min(CHUNK, need, pick.capacity);
    pick.tank.left -= volume;
    district.got += volume;
    for (const { from, pipe } of pick.steps) {
      pipe.left -= volume;
      pipe.flow += from === pipe.a ? volume : -volume;
    }
    return true;
  }

  const ranked = [...districts].sort((a, b) => b.priority - a.priority);
  for (const d of ranked.filter((x) => x.critical)) while (allocate(d));
  const others = ranked.filter((x) => !x.critical);
  while (others.map(allocate).some(Boolean));

  const sum = (key) => districts.reduce((n, d) => n + d[key], 0);
  const pct = (got, of) => Math.round((1000 * got) / of) / 10;
  return {
    total: pct(sum("got"), sum("demand")),
    districts: Object.fromEntries(districts.map((d) => [d.id, pct(d.got, d.demand)])),
    flows: pipes.map((p) => p.flow),
  };
}

if (typeof module !== "undefined") module.exports = { runCity, HOSPITAL_MAIN };
