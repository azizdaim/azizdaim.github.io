// Run with: node tests/aquagrid.test.js
// Expected values are the Python engine's own outputs/*.json: [total, W, H, C, U, E, I].
const assert = require("node:assert");
const { runCity, HOSPITAL_MAIN } = require("../js/aquagrid.js");
const main = { broken: [HOSPITAL_MAIN] };
const cases = [
  ["normal", {}, [100, 100, 100, 100, 100, 100, 100]],
  ["pipe_failure", main, [93.6, 100, 61.1, 100, 100, 100, 100]],
  ["drought", { supply: 0.65 }, [78, 81.2, 100, 60.9, 93.3, 70, 70.6]],
  ["demand_spike", { demand: 1.4 }, [85.7, 88.2, 100, 68.3, 100, 78.6, 87.4]],
  ["combined", { ...main, supply: 0.65, demand: 1.4 }, [55.7, 58.8, 43.7, 49.7, 76.2, 52.9, 58.8]],
];
for (const [name, options, expected] of cases) {
  const r = runCity(options);
  assert.deepStrictEqual([r.total, ...Object.values(r.districts)], expected, name);
}
console.log(`${cases.length} scenarios match the Python engine`);
