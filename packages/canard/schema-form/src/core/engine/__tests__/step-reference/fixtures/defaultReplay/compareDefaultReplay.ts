import { expect } from 'vitest';

import type { ReplayProperties } from './captureReplayProperties';
import type { runDefaultReplay } from './runDefaultReplay';

/**
 * Compare discovered channels independently so failures name the winning key.
 * @param observed - Property snapshots in operation order
 * @param expected - Corresponding frozen property snapshots
 * @param label - Form and observation boundary kind
 * @param propertyOperands - Compare the snapshots directly for generated failure diagnostics
 */
function compareProperties(
  observed: readonly (ReplayProperties | undefined)[],
  expected: readonly (ReplayProperties | undefined)[],
  label: string,
  propertyOperands?: true,
): void {
  const maps = (rows: typeof observed) => rows.map((row) => new Map(row));
  const actual = maps(observed);
  const baseline = maps(expected);
  const keys = new Set([...actual, ...baseline].flatMap((row) => [...row.keys()]));
  for (const key of keys) {
    const name = key.startsWith('string:') ? key.slice('string:'.length) : key;
    const mismatch = actual.findIndex((row, index) =>
      row.has(key) !== baseline[index]?.has(key) ||
      !Object.is(row.get(key), baseline[index]?.get(key)),
    );
    if (propertyOperands && mismatch !== -1) {
      expect.soft(actual.map((row) => [row.has(key), row.get(key)]), `${label}.${name}`)
        .toStrictEqual(baseline.map((row) => [row.has(key), row.get(key)]));
    } else expect.soft(mismatch, `${label}.${name} at capture ${mismatch}`).toStrictEqual(-1);
  }
}

/**
 * Compare frozen and current observations. The view, solved and outcome captures are structural (values, order and
 * key sets); everything handed out is compared exactly, object identity included.
 * @param current - Replay through the current mounted engine
 * @param frozen - Replay through the frozen U4 pipeline
 * @param scene - Diagnostic label for the particular schema and load
 * @param propertyOperands - Compare full property operands when reporting generated witnesses
 */
export function compareDefaultReplay(
  current: ReturnType<typeof runDefaultReplay>,
  frozen: ReturnType<typeof runDefaultReplay>,
  scene: string,
  propertyOperands?: true,
): void {
  expect.soft(
    current.frames.map(({ stage }) => stage),
    `${scene} · boundaries`,
  ).toStrictEqual(frozen.frames.map(({ stage }) => stage));
  const channels = new Set(
    [...current.frames, ...frozen.frames].flatMap((frame) => Reflect.ownKeys(frame)),
  );
  for (const channel of channels) {
    if (channel === 'stage' || channel === 'properties') continue;
    expect.soft(
      current.frames.map((frame) => Reflect.get(frame, channel)),
      `${scene} · ${String(channel)}`,
    ).toStrictEqual(frozen.frames.map((frame) => Reflect.get(frame, channel)));
  }
  compareProperties(
    current.frames.map(({ properties }) => properties),
    frozen.frames.map(({ properties }) => properties),
    `${scene} · view`, propertyOperands,
  );
  expect.soft(current.solves.length, `${scene} · solve boundaries`).toBe(
    frozen.solves.length,
  );
  compareProperties(current.solves, frozen.solves, `${scene} · solved`, propertyOperands);
  expect.soft(current.outcomes.length, `${scene} · outcome boundaries`).toBe(
    frozen.outcomes.length,
  );
  compareProperties(current.outcomes, frozen.outcomes, `${scene} · outcome`, propertyOperands);
  const slots = [...new Set([
    ...current.references.slots, ...frozen.references.slots,
  ])].sort();
  expect.soft(
    current.references.lookups.map((lookup) => slots.map(lookup)),
    `${scene} · slot lookups`,
  ).toStrictEqual(frozen.references.lookups.map((lookup) => slots.map(lookup)));
  expect.soft(current.reports, `${scene} · delivered reports`).toStrictEqual(
    frozen.reports,
  );
  expect.soft(current.thrown, `${scene} · thrown report`).toStrictEqual(
    frozen.thrown,
  );
  expect.soft(current.operationErrors, `${scene} · operation error surfaces`).toStrictEqual(
    frozen.operationErrors,
  );
  expect.soft(current.output, `${scene} · committed output`).toStrictEqual(
    frozen.output,
  );
  expect.soft(current.outputs, `${scene} · operation outputs`).toStrictEqual(
    frozen.outputs,
  );
  expect.soft(current.handedOut.nodes, `${scene} · node properties by identity`).toStrictEqual(
    frozen.handedOut.nodes,
  );
  expect.soft(current.handedOut.payloads, `${scene} · listener payloads by identity`).toStrictEqual(
    frozen.handedOut.payloads,
  );
  expect.soft(current.handedOut.outputs, `${scene} · root outputs by identity`).toStrictEqual(
    frozen.handedOut.outputs,
  );
  expect.soft(current.publishedIsPrevious, `${scene} · published is the previous view`).toStrictEqual(
    frozen.publishedIsPrevious,
  );
}
