// Design 4 section 5 scene d: the closing payload. In every Solve of corpus K the view's map
// `terminalSources` holds exactly the payload of each live reading with `terminalSource`, by
// slot; on facts s2c the committed readings differ from a fresh Solve only by that member; the
// host's committed source after the close and the reviewer's closing scenes are pinned. Scene X
// pins the operation after the close with and without the committed payload; scene Y pins hosts
// whose reading could be kept across Solves and operations while carrying a payload; its probe
// wraps the view's one keep decision, `compareFieldReading`, wherever a held reading exists.
import { describe, expect, it, vi } from 'vitest';

import { createTerminalScenes } from './fixtures/terminal/createTerminalScenes';
import { isScaleScene } from './fixtures/corpus/isScaleScene';
import { corpus, observe } from './fixtures/closingPayload.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));

/** Each judgment of a working write: address, staged payload, earlier writes of the step, verdict. */
const misfitJudgments = vi.hoisted((): string[] => []);

/** Each `compareFieldReading` decision whose held or built reading carries a payload, with its verdict. */
const keepDecisions = vi.hoisted((): string[] => []);

/** Every `compareFieldReading` decision with a held reading, by pointer, so that a probe that never runs is visible. */
const keepCalls = vi.hoisted((): string[] => []);

vi.mock(
  '../../settle/solve/utils/view/compareFieldReading',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../settle/solve/utils/view/compareFieldReading')
      >();
    const compareFieldReading: typeof actual.compareFieldReading = (
      previous,
      reading,
      attachments,
    ) => {
      const unequal = actual.compareFieldReading(previous, reading, attachments);
      if (!previous) return unequal;
      const pointer = reading.context.dataPath || '/';
      const keeps = unequal.length === 0;
      keepCalls.push(`${pointer} ${keeps ? 'kept' : 'rebuilt'}`);
      if (previous.terminalSource || reading.terminalSource)
        keepDecisions.push(
          `${pointer} previous terminalSource ${previous.terminalSource ? JSON.stringify(previous.terminalSource.value) : 'absent'}, field terminalSource ${reading.terminalSource ? JSON.stringify(reading.terminalSource.value) : 'absent'}, ${keeps ? 'kept' : 'rebuilt'}`,
        );
      return unequal;
    };
    return { ...actual, compareFieldReading };
  },
);

/** Each judgment with whether the branch reading the committed `terminalSource` decided it. */
const misfitBranches = vi.hoisted((): string[] => []);

vi.mock(
  '../../settle/operation/utils/writes/readWorkingMisfit',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../settle/operation/utils/writes/readWorkingMisfit')
      >();
    const { isWithinPath } = await import(
      '../../settle/utils/readings/isWithinPath'
    );
    const readWorkingMisfit: typeof actual.readWorkingMisfit = (
      step,
      source,
    ) => {
      const isMisfit = actual.readWorkingMisfit(step, source);
      const field =
        source.instance === undefined
          ? undefined
          : step.baseline.fields.get(source.instance);
      misfitJudgments.push(
        `/${source.path.join('/')} staged ${field?.terminalSource ? JSON.stringify(field.terminalSource.value) : 'absent'}, ${step.applied.length} earlier, ${isMisfit ? 'misfit' : 'fits'}`,
      );
      // Mirrors the guards before and at the terminalSource branch of the judge.
      const takesTerminalBranch =
        field !== undefined &&
        step.applied.length > 0 &&
        !!field.terminalSource &&
        !step.applied.some(({ path }) => isWithinPath(path, source.path));
      misfitBranches.push(
        `/${source.path.join('/')} committed terminalSource ${field?.terminalSource ? JSON.stringify(field.terminalSource.value) : 'absent'}, ${step.applied.length} earlier, terminal branch ${takesTerminalBranch ? 'taken' : 'not taken'}, ${isMisfit ? 'misfit' : 'fits'}`,
      );
      return isMisfit;
    };
    return { ...actual, readWorkingMisfit };
  },
);

/** Entries compared over corpus K, pinned so that a shrinking corpus is visible. */
const ENTRIES_COMPARED = 2;

describe('the view map of staged payloads against the live readings', () => {
  for (const scene of [...corpus, ...createTerminalScenes()].filter((scene) => isScaleScene(scene)))
    it(`terminalSources equals the readings' payloads by slot in ${scene.name}`, async () => {
      expect((await observe(scene)).differences).toEqual([]);
    });
});

it('compares the staged payloads of every Solve of the corpus', async () => {
  let entries = 0;
  for (const scene of corpus) entries += (await observe(scene)).entries;
  expect(entries).toBe(ENTRIES_COMPARED);
});
