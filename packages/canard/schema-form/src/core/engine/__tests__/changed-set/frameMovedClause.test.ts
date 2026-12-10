// The premise that lets the view reach the children of a moved occurrence by the journal alone: at
// every occurrence whose held reading sits at another pointer (an array item moved by a list edit),
// the journal names every child. Counted over the scene families and the scale row
// array-front-insert: `moved` is how many such occurrences the walk met, `children` how many children
// they list, `unnamed` the children whose pointer J does not name, by itself or through a pointer
// below it.
import { describe, expect, it, vi } from 'vitest';

import { createFailureScenes } from './fixtures/claims/createFailureScenes';
import { createNotLiveScenes } from './fixtures/claims/createNotLiveScenes';
import { createPresenceScenes } from './fixtures/claims/createPresenceScenes';
import { createProverScenes } from './fixtures/claims/createProverScenes';
import { createRuleReadingScenes } from './fixtures/claims/createRuleReadingScenes';
import { createCorpus } from './fixtures/corpus/createCorpus';
import { runScene } from './fixtures/corpus/runScene';
import type { CorpusScene } from './fixtures/corpus/types';
import { createFindingScenes } from './fixtures/fullWalk/createFindingScenes';
import { createOtherFamilyScenes } from './fixtures/fullWalk/createOtherFamilyScenes';
import { createViewScenes } from './fixtures/fullWalk/createViewScenes';
import { disarmFullWalkProbe } from './fixtures/fullWalk/fullWalkProbe';
import { type MovedCount, armMovedCount, arrayScenes } from './fixtures/frameMovedClause.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

describe('a moved occurrence: the journal names every child the frame rule would force', () => {
  const families: Readonly<Record<string, () => readonly CorpusScene[]>> = {
    K: createCorpus,
    view: createViewScenes,
    otherFamily: () => createOtherFamilyScenes([]),
    finding: () => Object.values(createFindingScenes()),
    prover: () => Object.values(createProverScenes()).map(({ scene }) => scene),
    failure: () => Object.values(createFailureScenes()),
    notLive: () => Object.values(createNotLiveScenes()),
    ruleReading: () => Object.values(createRuleReadingScenes()),
    presence: () => Object.values(createPresenceScenes()),
    arrays: () => arrayScenes,
  };
  /** Moved occurrences met per family and the children they list, by measurement. */
  const MOVED: Readonly<Record<string, { moved: number; children: number }>> = {
    K: { moved: 22, children: 0 },
    view: { moved: 2, children: 0 },
    otherFamily: { moved: 2, children: 1 },
    finding: { moved: 0, children: 0 },
    prover: { moved: 0, children: 0 },
    failure: { moved: 0, children: 0 },
    notLive: { moved: 0, children: 0 },
    ruleReading: { moved: 0, children: 0 },
    presence: { moved: 0, children: 0 },
    arrays: { moved: 57, children: 42 },
  };

  it.each(Object.keys(families).filter((family) => !['K', 'presence'].includes(family)))('family %s', async (family) => {
    const count: MovedCount = { moved: 0, children: 0, unnamed: [] };
    let where = '';
    armMovedCount(count, () => where);
    try {
      for (const scene of families[family]())
        await runScene(scene, (step) => {
          where = `${scene.name} ${step}`;
        });
    } finally {
      disarmFullWalkProbe();
    }
    expect(count.unnamed).toEqual([]);
    expect({ moved: count.moved, children: count.children }).toEqual(MOVED[family]);
  }, 120_000);
});
