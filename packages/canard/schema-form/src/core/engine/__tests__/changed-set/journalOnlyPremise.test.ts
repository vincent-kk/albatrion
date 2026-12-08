// The premise pin restricted to the journal alone (no emitters, no terminal hosts, no side inputs)
// over K, N1 to N9, S1 to S10 (with S4b), M3 and P13, with judge W's comparison in every Solve.
// Every change outside is classed alpha, beta, a flag change or OTHER (observeJournalOnly); this is
// also the designer's refutation scene 2 (emitters are alpha and beta).
import { describe, expect, it, vi } from 'vitest';

import { WriteOption } from '../../types/value';
import { JOURNAL_ONLY_FACTS } from './fixtures/claims/journalOnlyPins';
import { observeJournalOnly } from './fixtures/claims/observeJournalOnly';
import { createCorpus } from './fixtures/corpus/createCorpus';
import { mountForm } from './fixtures/corpus/mountForm';
import type { CorpusScene } from './fixtures/corpus/types';
import { writeAt } from './fixtures/corpus/writeAt';
import { createFindingScenes } from './fixtures/fullWalk/createFindingScenes';
import { createOtherFamilyScenes } from './fixtures/fullWalk/createOtherFamilyScenes';
import { createViewScenes } from './fixtures/fullWalk/createViewScenes';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

/** The mode-change scene of proposition P13, as otherFamilyScenes.test.ts builds it. */
const modeChange: CorpusScene = {
  name: 'P13 automatic writes off, then on',
  mount: () =>
    mountForm(
      {
        type: 'object',
        properties: {
          src: { type: 'number' },
          d: { type: 'number', controls: { derived: '../src + 1' } },
        },
      },
      { src: 1 },
    ),
  steps: [
    writeAt('/src', 2, WriteOption.DisableAutomaticWrites),
    writeAt('/src', 3, WriteOption.EnableAutomaticWrites),
    writeAt('/src', 4),
  ],
};

const scenes: readonly CorpusScene[] = [
  ...createCorpus(),
  ...createViewScenes(),
  ...createOtherFamilyScenes([]),
  createFindingScenes().M3,
  modeChange,
];

describe('the journal-only premise pin', () => {
  it('classes every change outside the journal on K, N1 to N9, S1 to S10, M3 and P13', async () => {
    const totals = { heldSolves: 0, changed: 0, alpha: 0, beta: 0, flags: 0, other: 0 };
    const outside: string[] = [];
    for (const scene of scenes) {
      const observation = await observeJournalOnly(scene);
      expect(observation.differences).toEqual([]);
      totals.heldSolves += observation.heldSolves;
      totals.changed += observation.changed;
      for (const [name, count] of Object.entries(observation.counts))
        totals[name as keyof typeof observation.counts] += count;
      outside.push(...observation.outside.map((line) => `${scene.name}: ${line}`));
    }
    dumpObserved('journalOnly', { totals, outside });
    expect({ totals, outside }).toEqual(JOURNAL_ONLY_FACTS.journalOnly);
  });

  it('turns red when the journal is emptied: every scene of K with a held change has a change outside', async () => {
    const silent: string[] = [];
    for (const scene of createCorpus()) {
      const { changed, outside } = await observeJournalOnly(scene, true);
      if (changed > 0 && outside.length === 0) silent.push(scene.name);
    }
    expect(silent).toEqual([]);
  });

  it('confirms the claim (designer scene 2, emitters are alpha and beta): with emitters, terminal hosts and side inputs removed, nothing outside is alpha, beta or OTHER; the two changes outside are flag changes', () => {
    const { totals, outside } = JOURNAL_ONLY_FACTS.journalOnly as {
      totals: Record<string, number>;
      outside: string[];
    };
    expect(totals).toEqual({ heldSolves: 252, changed: 870, alpha: 0, beta: 0, flags: 2, other: 0 });
    expect(outside.filter((line) => !line.includes(' FLAGS '))).toEqual([]);
  });
});
