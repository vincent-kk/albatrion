import { expect, it } from 'vitest';
import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';
import { compareHandedOut } from './fixtures/defaultReplay/compareHandedOut';
import { lateReadingScenes } from './fixtures/defaultReplay/lateReadingScenes';
import { readIdsContinuity } from './fixtures/defaultReplay/readIdsContinuity';
import { switchBorrowingOff } from './fixtures/defaultReplay/switchBorrowingOff';

let variants: Promise<Awaited<ReturnType<typeof buildDefaultReplay>>[]> | undefined;

/** The tip with borrowing off: the oracle for whether a node hands out a new selected ids object. */
const buildUnborrowed = () => buildDefaultReplay('current', { capture: {}, changesEngine: true, transform: switchBorrowingOff });

it.each(lateReadingScenes)('reads late readings, handler contexts and handed-out objects as the base does after %s', async (name, scene) => {
  const [frozen, current, unborrowed] = await (variants ??= Promise.all([buildDefaultReplay('frozen'), buildDefaultReplay('current'), buildUnborrowed()]));
  const expected = frozen(scene);
  const actual = current(scene);
  compareHandedOut(actual, expected, name);
  const oracle = unborrowed(scene);
  expect(actual.handedOut.createdPaths, `${name} · created nodes`).toStrictEqual(oracle.handedOut.createdPaths);
  expect(readIdsContinuity(actual.handedOut.selectedIds), `${name} · ids continuity`).toStrictEqual(readIdsContinuity(oracle.handedOut.selectedIds));
  // Scene preconditions, read from the frozen run's own labels.
  const edges = expected.lateIdentities?.edgeFields;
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
    expect(expected.lateIdentities?.published[0]).toBe(expected.lateIdentities?.published[1]);
    // A refused write publishes the view its Solve received: publishRecordOutcome.ts:78 reads that identity to
    // deliver the refusal as a warning without a new record.
    expect(actual.publishedIsPrevious[1], `${name} · the refused outcome publishes its previous view`).toBe(true);
  }
  // The tip against itself: a retained view returns the same objects when read twice.
  expect(actual.lateIdentities?.matrix).toStrictEqual(actual.lateIdentities?.again);
  expect(actual.late).toStrictEqual(expected.late);
  expect(actual.outputs).toStrictEqual(expected.outputs);
  expect(actual.operationErrors).toStrictEqual(expected.operationErrors);
  expect(actual.reports).toStrictEqual(expected.reports);
}, 60_000);
