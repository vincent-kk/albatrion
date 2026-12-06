import { expect, it } from 'vitest';

import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';
import { compareHandedOut } from './fixtures/defaultReplay/compareHandedOut';
import { readIdsContinuity } from './fixtures/defaultReplay/readIdsContinuity';
import { replayCorpus } from './fixtures/defaultReplay/replayCorpus';
import { switchBorrowingOff } from './fixtures/defaultReplay/switchBorrowingOff';

let variants: Promise<Awaited<ReturnType<typeof buildDefaultReplay>>[]> | undefined;

/** The tip with borrowing off: the oracle for whether a node hands out a new selected ids object. */
const buildUnborrowed = () => buildDefaultReplay('current', { capture: {}, changesEngine: true, transform: switchBorrowingOff });

it.each(Object.entries(replayCorpus.lateStages))('first reads %s after replay closes', async (name, scene) => {
  const [frozen, current, unborrowed] = await (variants ??= Promise.all([buildDefaultReplay('frozen'), buildDefaultReplay('current'), buildUnborrowed()]));
  const expected = frozen(scene);
  const actual = current(scene);
  compareHandedOut(actual, expected, name);
  const oracle = unborrowed(scene);
  expect(actual.handedOut.createdPaths, `${name} · created nodes`).toStrictEqual(oracle.handedOut.createdPaths);
  expect(readIdsContinuity(actual.handedOut.selectedIds), `${name} · ids continuity`).toStrictEqual(readIdsContinuity(oracle.handedOut.selectedIds));
  const samples = expected.late?.samples;
  expect(samples?.length).toBeGreaterThan(0);
  expect(samples?.some((fields) => fields.some((field) => field?.[0] !== undefined))).toBe(true);
  if (scene.lateStage === 'fill') expect(samples?.length).toBeGreaterThan(1);
  if (name.includes('attachment')) expect(actual.lateBorrowed).toContain(scene.latePaths?.[0]);
  if (name.includes('virtual group')) expect(actual.observedBorrowed).toContain(scene.latePaths?.[0]);
  expect(actual.late).toStrictEqual(expected.late);
  expect(actual.outputs).toStrictEqual(expected.outputs);
  expect(actual.reports).toStrictEqual(expected.reports);
  expect(actual.thrownCode).toBe(expected.thrownCode);
  expect(actual.operationErrors).toStrictEqual(expected.operationErrors);
}, 60_000);
