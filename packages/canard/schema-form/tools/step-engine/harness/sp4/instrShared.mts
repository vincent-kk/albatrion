import { packageRoot } from '../../paths.mjs';
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { loadBundleArm } from '../../core-m1/p6/loadBundleArm.mts';

const pkg = packageRoot;
const fixtures = pkg + '/src/core/engine/__tests__/scale-table/fixtures/scenarios/';
const { prepareScenario } = await import(fixtures + 'prepareScenario.ts');
const { scenarios } = await import(fixtures + 'scenarios.ts');
const [output, cell] = process.argv.slice(2);
const [scenario, width] = cell.split('=');
if (!Object.hasOwn(scenarios, scenario) || !/^[1-9]\d*$/.test(width))
  throw new Error(`Invalid cell ${cell}`);
const workload = scenarios[scenario](Number(width));
const arms = await Promise.all(['current', 'other'].map((name) =>
  loadBundleArm({ name, path: `${output}/${name}.mjs` })));
const require = createRequire(import.meta.url);
const instructions = require('../../out/native/count.node') as () => number;
const threadCpu = require('../../out/native/cpu.node') as () => number;
const rounds = cell === 'commit=64' ? 5 : 3;
const operations = 28;
const collect = global.gc!;
const slots = [];

for (let operation = 0; operation < 80; operation++)
  for (const arm of arms) prepareScenario(workload, arm.engine)();

for (let round = -1; round < rounds; round++) {
  const [first, second] = round % 2 === 0 ? arms : [...arms].reverse();
  for (const arm of [first, second, second, first]) {
    let retired = 0, threadNs = 0, deliveries = 0;
    for (let operation = 0; operation < operations; operation++) {
      const run = prepareScenario(workload, arm.engine, () => deliveries++);
      const before = deliveries;
      collect();
      const startCpu = threadCpu(), startInstructions = instructions();
      run();
      retired += instructions() - startInstructions;
      threadNs += threadCpu() - startCpu;
      if (deliveries - before < (workload.expectedDeliveries ?? 0))
        throw new Error(`Missing deliveries in ${arm.name} for ${cell}`);
    }
    if (round >= 0)
      slots.push({ round, arm: arm.name, instructions: retired / operations, threadNs: threadNs / operations, deliveries });
  }
}

const means = arms.map(({ name }) => {
  const samples = slots.filter((slot) => slot.arm === name);
  return {
    instructions: samples.reduce((sum, slot) => sum + slot.instructions, 0) / samples.length,
    threadNs: samples.reduce((sum, slot) => sum + slot.threadNs, 0) / samples.length,
    deliveries: samples.reduce((sum, slot) => sum + slot.deliveries, 0),
  };
});
const [current, other] = means;
if (current.deliveries !== other.deliveries) throw new Error(`Delivery count differs for ${cell}`);
const ratios = { instructions: current.instructions / other.instructions, threadNs: current.threadNs / other.threadNs };
const repeats = Array.from({ length: rounds }, (_, round) => {
  const rows = slots.filter((slot) => slot.round === round);
  const [a, b] = arms.map(({ name }) => rows.filter((row) => row.arm === name));
  return {
    instructions: (a[0].instructions + a[1].instructions) / (b[0].instructions + b[1].instructions),
    threadNs: (a[0].threadNs + a[1].threadNs) / (b[0].threadNs + b[1].threadNs),
  };
});
const spread = {
  instructions: Math.max(...repeats.map((row) => row.instructions)) - Math.min(...repeats.map((row) => row.instructions)),
  threadNs: Math.max(...repeats.map((row) => row.threadNs)) - Math.min(...repeats.map((row) => row.threadNs)),
};
writeFileSync(`${output}/${cell}.json`, JSON.stringify({
  cell, node: process.version, runtimeFlags: process.execArgv, arms: arms.map(({ name, sha256 }) => ({ name, sha256 })),
  operations, current, other, ratios, repeats, spread, slots,
}, null, 2));
console.log(cell, 'instructions/op', current.instructions.toFixed(1), other.instructions.toFixed(1), ratios.instructions.toFixed(4),
  'thread ns/op', current.threadNs.toFixed(1), other.threadNs.toFixed(1), ratios.threadNs.toFixed(4),
  'repeat spread', spread.instructions.toFixed(4), spread.threadNs.toFixed(4));
const limit = process.env.INSTR_RATIO_LIMIT;
if (limit !== undefined && ratios.instructions > Number(limit)) {
  console.error(`${cell} instruction ratio ${ratios.instructions.toFixed(4)} exceeds ${limit}`);
  process.exitCode = 1;
}
