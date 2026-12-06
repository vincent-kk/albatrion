import { expect, it } from 'vitest';
import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';
import { compareHandedOut } from './fixtures/defaultReplay/compareHandedOut';
import { lateReadingScenes } from './fixtures/defaultReplay/lateReadingScenes';
import { readIdsContinuity } from './fixtures/defaultReplay/readIdsContinuity';
import { switchBorrowingOff } from './fixtures/defaultReplay/switchBorrowingOff';

let variants: Promise<Awaited<ReturnType<typeof buildDefaultReplay>>[]> | undefined;

/** The tip with borrowing off: the oracle for whether a node hands out a new selected ids object. */
const buildUnborrowed = () => buildDefaultReplay('current', { capture: {}, changesEngine: true, transform: switchBorrowingOff });

it.each(lateReadingScenes)('retains late observation identities after %s', async (name, scene) => {
  const [frozen, current, unborrowed] = await (variants ??= Promise.all([buildDefaultReplay('frozen'), buildDefaultReplay('current'), buildUnborrowed()]));
  const expected = frozen(scene);
  const actual = current(scene);
  compareHandedOut(actual, expected, name);
  const oracle = unborrowed(scene);
  expect(actual.handedOut.createdPaths, `${name} · created nodes`).toStrictEqual(oracle.handedOut.createdPaths);
  expect(readIdsContinuity(actual.handedOut.selectedIds), `${name} · ids continuity`).toStrictEqual(readIdsContinuity(oracle.handedOut.selectedIds));
  const edges = expected.late?.edgeFields;
  if (name.startsWith('failed')) {
    expect(edges?.[1]?.[0]).toBe('budget');
    expect(edges?.[1]?.[1]).toBe(edges?.[2]?.[1]);
    expect(edges?.[1]?.[1]).not.toBe(edges?.[1]?.[2]);
  }
  if (name.startsWith('derived refusal')) {
    expect(edges?.[1]?.[0]).toBe('solved');
    expect(expected.late?.outcomes[1]?.find(([key]) => key === 'string:reports')?.[1]).toContain('valueRefused');
  }
  if (name.startsWith('refused')) {
    expect(expected.late?.outcomes[1]?.find(([key]) => key === 'string:reports')?.[1]).toContain('valueRefused');
    expect(edges).toHaveLength(3);
    expect(expected.late?.published[0]).toBe(expected.late?.published[1]);
  }
  expect(actual.late?.matrix).toStrictEqual(actual.late?.again);
  expect(actual.late).toStrictEqual(expected.late);
  expect(actual.outputs).toStrictEqual(expected.outputs);
  expect(actual.operationErrors).toStrictEqual(expected.operationErrors);
  expect(actual.reports).toStrictEqual(expected.reports);
}, 60_000);
