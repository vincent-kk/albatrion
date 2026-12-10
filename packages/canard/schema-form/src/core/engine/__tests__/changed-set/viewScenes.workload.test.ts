// Slice 6 scenes N1 to N9 (design section 3), each pinned on the present code with judge W's
// comparison running in every Solve. N2 runs on corpus K through the frames of takeProjectedReading.
import { describe, expect, it, vi } from 'vitest';

import { createCorpus } from './fixtures/corpus/createCorpus';
import { observeFullWalk } from './fixtures/fullWalk/observeFullWalk';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';
import { PRESENT_FACTS } from './fixtures/fullWalk/viewScenePins';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

describe('N2 on K: frames the view takes', () => {
  it('gives every live field canAllocate true and lists the not live fields it takes', async () => {
    const liveWithoutAllocation: string[] = [];
    const notLive: Record<string, number> = {};
    for (const scene of createCorpus()) {
      const { differences } = await observeFullWalk(scene, {
        inspect: (call, label) => {
          for (const frame of call.frames) {
            if (frame.isLive && !frame.canAllocate)
              liveWithoutAllocation.push(`${scene.name} ${label} ${frame.pointer}`);
            if (!frame.isLive) notLive[`${scene.name} ${frame.pointer}`] = (notLive[`${scene.name} ${frame.pointer}`] ?? 0) + 1;
          }
        },
      });
      expect(differences).toEqual([]);
    }
    dumpObserved('N2', notLive);
    expect(liveWithoutAllocation).toEqual([]);
    expect(notLive).toEqual(PRESENT_FACTS.N2);
  });
});
