// CLI entry: show changes in measurements sharing the same pinned denominator and protocol.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { parseArgs } from 'node:util';

import { readJson } from './io.mjs';
import { validateRecord } from './validate.mjs';
import { parseSummary } from './writeSummary.mjs';

/** Compare the union of keys without dividing incompatible or invalid observations. */
export function compareRecords(previous, next) {
  const issues = [];
  if (!isDeepStrictEqual(previous.arms.base, next.arms.base))
    issues.push('denominator');
  for (const key of ['protocol', 'harness', 'environment'])
    if (!isDeepStrictEqual(previous[key], next[key])) issues.push(key);
  if (previous.controls.noisy.length || next.controls.noisy.length)
    issues.push('noisy-control');
  const epsilon = Math.max(previous.controls.epsilon, next.controls.epsilon);
  const key = ({ series, id, scenarioVersion, width }) =>
    [series, id, scenarioVersion, width].join(':');
  const oldCells = new Map(previous.cells.map((cell) => [key(cell), cell]));
  const newCells = new Map(next.cells.map((cell) => [key(cell), cell]));
  if (
    oldCells.size !== previous.cells.length ||
    newCells.size !== next.cells.length
  )
    issues.push('duplicate-cell');
  return [...new Set([...oldCells.keys(), ...newCells.keys()])].map((id) => {
    const old = oldCells.get(id);
    const current = newCells.get(id);
    const reasons = [...issues];
    if (!old || !current) reasons.push('missing-cell');
    else {
      if (old.inputHash !== current.inputHash) reasons.push('scenario-input');
      if (old.verdict === 'invalid' || current.verdict === 'invalid')
        reasons.push('invalid-cell');
      if (!old.ratio || !current.ratio) reasons.push('unpaired');
    }
    const delta = reasons.length
      ? null
      : current.ratio.median / old.ratio.median;
    const transition =
      old && current
        ? ['base', 'candidate']
            .map((role) => [
              role,
              old[role].refusal ?? old[role].status,
              current[role].refusal ?? current[role].status,
            ])
            .filter(([, before, after]) => before !== after)
        : null;
    const iqrOverlaps =
      delta === null
        ? null
        : old.ratio.q1 <= current.ratio.q3 && current.ratio.q1 <= old.ratio.q3;
    return {
      id,
      previous: old?.ratio ?? null,
      next: current?.ratio ?? null,
      delta,
      epsilon,
      withinNoise: delta === null ? null : Math.abs(delta - 1) <= epsilon,
      iqrOverlaps,
      transition,
      reasons,
    };
  });
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const { values } = parseArgs({
    options: { old: { type: 'string' }, new: { type: 'string' } },
  });
  const summaries = values.old.endsWith('.tsv');
  if (summaries !== values.new.endsWith('.tsv'))
    throw new Error('Compare two summaries or two raw records');
  const read = summaries
    ? (path) => parseSummary(readFileSync(path, 'utf8'))
    : readJson;
  const old = read(values.old);
  const next = read(values.new);
  const isOldValid = summaries ? old.isValid : validateRecord(old);
  const isNewValid = summaries ? next.isValid : validateRecord(next);
  const rows = compareRecords(old, next);
  for (const row of rows) console.log(JSON.stringify(row));
  const disqualifiers = new Set([
    'denominator',
    'protocol',
    'harness',
    'environment',
    'noisy-control',
    'duplicate-cell',
    'missing-cell',
    'scenario-input',
    'invalid-cell',
  ]);
  if (
    !isOldValid ||
    !isNewValid ||
    rows.some(({ reasons }) =>
      reasons.some((reason) => disqualifiers.has(reason)),
    )
  )
    process.exitCode = 1;
}
