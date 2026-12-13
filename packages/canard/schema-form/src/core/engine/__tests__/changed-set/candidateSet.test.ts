// Slice 6 premise pin (design section 3): in every Solve with a held view, every occurrence whose
// reading differs by content from the held one, that entered, or that pushed an advance or changed
// its attachments, is in the candidate set V0 or reached by an S-visit or a frame edge.
import { describe, expect, it, vi } from 'vitest';

import { isScaleScene } from './fixtures/corpus/isScaleScene';
import { corpus, observe } from './fixtures/candidateSet.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

describe('premise pin: the candidate set covers every change on K', () => {
  it.each(corpus.map((scene) => [scene.name, scene] as const).filter(([, scene]) => !isScaleScene(scene)))('%s', async (_, scene) => {
    const { outside, differences } = await observe(scene);
    expect(differences).toEqual([]);
    expect(outside).toEqual([]);
  });
});
