// Node CLI loaded through tsx; all timed operations use the selected built bundles.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

import { loadArm } from './utils/loadArm';
import { measureGuideCalibration } from './utils/measureGuideCalibration';
import { measureMemory } from './utils/measureMemory';
import { parseCommand } from './utils/parseCommand';
import { runComparison } from './utils/runComparison';

const command = parseCommand(process.argv.slice(2));
const arms = [];
for (const input of command.inputs) arms.push(await loadArm(input));
const bundleMetadata = arms.map(({ name, path, sha256 }) => ({
  name,
  path,
  sha256,
}));
const collect = globalThis.gc;
let report: object;
if (command.mode === 'memory') {
  if (!collect)
    throw new Error(
      'Start Node with --expose-gc for retained heap measurement',
    );
  const { small, large, repeats } = command;
  const memory = [];
  for (const arm of arms)
    memory.push(await measureMemory(arm, small, large, repeats, collect));
  console.table(
    memory.map(({ arm, bytesPerField }) => ({ arm, ...bytesPerField })),
  );
  report = {
    mode: command.mode,
    arms: bundleMetadata,
    small,
    large,
    repeats,
    memory,
  };
} else {
  const { rounds, minMs, selections } = command;
  const guideCalibrationMs = measureGuideCalibration();
  const comparisons = await runComparison(
    arms,
    selections,
    rounds,
    minMs,
    collect,
  );
  console.table(
    comparisons.flatMap(({ scenario, size, ratios, unavailable }) => [
      ...ratios.map(({ numerator, denominator, median, q1, q3 }) => ({
        scenario,
        size,
        pair: `${numerator} / ${denominator}`,
        median: median.toFixed(3),
        q1: q1.toFixed(3),
        q3: q3.toFixed(3),
      })),
      ...unavailable.map(({ arm, status, reason }) => ({
        scenario,
        size,
        arm,
        status,
        reason,
      })),
    ]),
  );
  report = {
    mode: command.mode,
    arms: bundleMetadata,
    rounds,
    minMs,
    forcedGc: Boolean(collect),
    guideCalibrationMs,
    comparisons,
  };
}
mkdirSync(dirname(command.output), { recursive: true });
writeFileSync(command.output, `${JSON.stringify(report, null, 2)}\n`);
