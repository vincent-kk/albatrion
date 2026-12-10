// Review claims M1, M2 and M3 on the path read of slice 6 S2, run: at the end of every Solve the
// product's path read (`instancesByPath.get`) is asked at every pointer of every occurrence of the
// projected tree, at every pointer a reader of that Solve asked and at every key of the frozen
// walk's map, and compared with the frozen walk's map (absent = undefined). Corpus K, the scale
// scenes at 256 and 1,024, and forms aimed at the claims. Each pinned difference is a present
// fact; the pins fail when it disappears.
import { describe, expect, it, vi } from 'vitest';
import { createScaleScenes } from './fixtures/corpus/scaleScenes';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';
import { observeAll, PRESENT } from './fixtures/pathReadEveryPointer.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(async () => {
  await import('./fixtures/fullWalk/installFullWalkProbe');
  await import('./fixtures/probe/installEngineProbe');
});

describe('the path read against the frozen walk at every pointer', () => {

  it.each([256, 1024])(
    'scale scenes at %i',
    async (size) => {
      const observed = await observeAll(createScaleScenes(size));
      dumpObserved(`scale ${size}`, observed);
      expect(observed).toEqual(PRESENT[`scale ${size}`]);
    },
    400_000,
  );
});
