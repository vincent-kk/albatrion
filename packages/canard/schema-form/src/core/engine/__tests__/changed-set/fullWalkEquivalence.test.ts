// Slice 6 judge W: after every Solve, the product's view walk returns, member by member, what
// today's full walk frozen in fixtures/fullWalk/frozen returns on the same solution. Corpus K is
// createCorpus(); the slice 6 scenes and the other family's scenes run W in their own files.
import { describe, expect, it, vi } from 'vitest';

import { isScaleScene } from './fixtures/corpus/isScaleScene';
import { corpus, observe } from './fixtures/fullWalkEquivalence.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

describe('judge W: the product view walk equals the frozen full walk', () => {
  it.each(corpus.map((scene) => [scene.name, scene] as const).filter(([, scene]) => !isScaleScene(scene)))(
    '%s',
    async (_, scene) => {
      const { differences, views } = await observe(scene);
      expect(views).toBeGreaterThan(0);
      expect(differences).toEqual([]);
    },
  );
});
