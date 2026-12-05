import { expect, it } from 'vitest';

import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';
import { replayCorpus } from './fixtures/defaultReplay/replayCorpus';

let variants: Promise<Awaited<ReturnType<typeof buildDefaultReplay>>[]> | undefined;

it.each(Object.entries(replayCorpus.lateStages))('first reads %s after replay closes', async (name, scene) => {
  const [frozen, current] = await (variants ??= Promise.all([buildDefaultReplay('frozen'), buildDefaultReplay('current')]));
  const expected = frozen(scene);
  const actual = current(scene);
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
