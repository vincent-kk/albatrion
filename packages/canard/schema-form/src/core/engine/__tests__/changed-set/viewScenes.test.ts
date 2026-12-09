// Slice 6 scenes N1 to N9 (design section 3), each pinned on the present code with judge W's
// comparison running in every Solve. N2 runs on corpus K through the frames of takeProjectedReading.
import { describe, expect, it, vi } from 'vitest';

import { createCorpus } from './fixtures/corpus/createCorpus';
import { createViewScenes } from './fixtures/fullWalk/createViewScenes';
import { observeFullWalk } from './fixtures/fullWalk/observeFullWalk';
import { dumpObserved, observeSceneFacts } from './fixtures/fullWalk/observeSceneFacts';
import { PRESENT_FACTS } from './fixtures/fullWalk/viewScenePins';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

/** Pointers whose facts each scene reads. */
const POINTERS: Readonly<Record<string, readonly string[]>> = {
  N1: ['/box', '/box/a', '/box/b'],
  N3: ['/d', '/d/p', '/d/q', '/d/x'],
  N4: ['/d', '/d/p', '/d/q', '/d/x'],
  N5: ['/g1', '/g2'],
  N6: ['/a', '/b', '/c', '/list/0', '/list/1', '/list/2'],
  N7: ['/host', '/host/k', '/u'],
  N8: ['/list', '/list/1', '/list/2', '/list/3'],
  N9: ['/host', '/host/x'],
};

describe('slice 6 scenes N1 and N3 to N9 on the present code', () => {
  it.each(createViewScenes().map((scene) => [scene.name, scene] as const))(
    '%s',
    async (name, scene) => {
      const label = name.slice(0, 2);
      const { facts, differences } = await observeSceneFacts(scene, POINTERS[label]);
      dumpObserved(label, facts);
      expect(differences).toEqual([]);
      expect(facts).toEqual(PRESENT_FACTS[label]);
    },
  );
});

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
