import { fileURLToPath as localPath } from 'node:url';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createInterface } from 'node:readline';

/** A measurement slot for one arm; each round holds two slots for each arm. */
type Slot = {
  round: number;
  arm: string;
  instructions: number;
  threadNs: number;
  deliveries: number;
};

/** State identifying the one measured bundle and its Node process. */
type ArmProcess = { name: string; sha256: string; node: string; runtimeFlags: string[] };

const [mode, output, cell, argument] = process.argv.slice(2);
const [scenario, width] = cell.split('=');
const rounds = cell === 'commit=64' ? 5 : 3;
const operations = 28;

if (mode === 'measure') await measure(argument);
else if (mode === 'compare') compare(argument);
else throw new Error(`Unknown instruction driver mode: ${mode}`);

/**
 * Warm one bundle and measure a slot for each round command sent by the shell.
 * @param name - The arm whose bundle to load, either current or other.
 */
async function measure(name: string): Promise<void> {
  if (name !== 'current' && name !== 'other') throw new Error(`Invalid arm ${name}`);
  const pkg = localPath(new URL('../../..', import.meta.url));
  const fixtures = pkg + '/src/core/engine/__tests__/scale-table/fixtures/scenarios/';
  const { prepareScenario } = await import(fixtures + 'prepareScenario.ts');
  const { scenarios } = await import(fixtures + 'scenarios.ts');
  if (!Object.hasOwn(scenarios, scenario) || !/^[1-9]\d*$/.test(width))
    throw new Error(`Invalid cell ${cell}`);
  const workload = scenarios[scenario](Number(width));
  const { loadBundleArm } = await import('../core-m1/p6/loadBundleArm.mts');
  const arm = await loadBundleArm({ name, path: `${output}/${name}.mjs` });
  const require = createRequire(import.meta.url);
  const instructions = require('../out/native/count.node') as () => number;
  const threadCpu = require('../out/native/cpu.node') as () => number;
  const collect = global.gc!;
  const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
  for (let operation = 0; operation < 80; operation++)
    prepareScenario(workload, arm.engine)();
  const processInfo: ArmProcess = { name, sha256: arm.sha256, node: process.version, runtimeFlags: process.execArgv };
  console.log(JSON.stringify(processInfo));

  let samples = 0;
  for await (const command of input) {
    const round = Number(command);
    if (round !== Math.floor(samples / 2) - 1) throw new Error(`Unexpected round ${command} for ${name}`);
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
        throw new Error(`Missing deliveries in ${name} for ${cell}`);
    }
    const slot: Slot = { round, arm: name, instructions: retired / operations, threadNs: threadNs / operations, deliveries };
    console.log(JSON.stringify(slot));
    if (++samples === (rounds + 1) * 2) {
      input.close();
      break;
    }
  }
  if (samples !== (rounds + 1) * 2) throw new Error(`Incomplete measurement for ${name} in ${cell}`);
}

/**
 * Compare the isolated slots and emit the standing gate's original row and JSON format.
 * @param scratch - The completed measurement records for the cell.
 */
function compare(scratch: string): void {
  const arms: ArmProcess[] = ['current', 'other'].map((name) =>
    JSON.parse(readFileSync(`${scratch}/${name}.json`, 'utf8')));
  const [first, second] = arms;
  if (first.node !== second.node || JSON.stringify(first.runtimeFlags) !== JSON.stringify(second.runtimeFlags))
    throw new Error(`Measurement runtimes differ for ${cell}`);
  const slots: Slot[] = readFileSync(`${scratch}/slots.jsonl`, 'utf8').trim().split('\n')
    .map((line) => JSON.parse(line)).filter((slot) => slot.round >= 0);
  const means = arms.map(({ name }) => {
    const samples = slots.filter((slot) => slot.arm === name);
    if (samples.length !== rounds * 2) throw new Error(`Incomplete slots for ${name} in ${cell}`);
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
    const [a, b] = arms.map(({ name }) => rows.filter((slot) => slot.arm === name));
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
    cell, node: first.node, runtimeFlags: first.runtimeFlags, arms: arms.map(({ name, sha256 }) => ({ name, sha256 })),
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
}
