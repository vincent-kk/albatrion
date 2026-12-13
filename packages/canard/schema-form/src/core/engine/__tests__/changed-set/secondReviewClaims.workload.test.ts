// The claims of the second review of the one-rule design (H1, M2, M4, M5, M7, H2), each pinned on
// what the present code does, with judge W's comparison in every Solve except M7's measurement, which
// counts like viewVisits.scaling.test.ts (the measured operation only, no frozen walk; W runs on the same
// scale scenarios at 64 inside K).
import { describe, expect, it, vi } from 'vitest';

import { SECOND_REVIEW_FACTS } from './fixtures/claims/secondReviewPins';
import { createCorpus } from './fixtures/corpus/createCorpus';
import { mountForm } from './fixtures/corpus/mountForm';
import type { CorpusScene } from './fixtures/corpus/types';
import { writeAt } from './fixtures/corpus/writeAt';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';
import { observeSolves } from './fixtures/secondReviewClaims.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));
await vi.hoisted(() => import('./fixtures/claims/installClaimsProbe'));

/** H2: a form without any gate or formula. */
const plainForm: CorpusScene = {
  name: 'H2 a form without gates or formulas',
  mount: () =>
    mountForm(
      { type: 'object', properties: { a: { type: 'string' }, list: { type: 'array', items: { type: 'number' } } } },
      { a: '', list: [1] },
    ),
  steps: [writeAt('/a', 'x'), writeAt('/list', [1, 2]), writeAt('/a', 'y')],
};

describe('H1 instancesByPath at a host the journal does not name', () => {

  it('on K: the pointers the outcome and flag readers look up in instancesByPath that the journal does not name, per Solve', async () => {
    const lines: string[] = [];
    let solvesSeen = 0;
    for (const scene of createCorpus()) {
      const { solves, differences } = await observeSolves(scene);
      expect(differences).toEqual([]);
      for (const { label, call, named, flagHosts } of solves) {
        solvesSeen++;
        if (!call.input.canonicalBindings?.previous) continue;
        const outcomes = [...new Set(call.solution.outcomes.map(({ pointer }) => pointer))].filter((pointer) => !named.has(pointer));
        const flags = [...new Set(flagHosts ?? [])].filter((pointer) => !named.has(pointer));
        if (outcomes.length || flags.length)
          lines.push(`${scene.name} ${label}: outcomes ${outcomes.join(',') || '-'}; flag hosts ${flags.join(',') || '-'}`);
      }
    }
    dumpObserved('H1 K', { solvesSeen, lines });
    expect({ solvesSeen, lines }).toEqual(SECOND_REVIEW_FACTS['H1 K']);
  });
});

describe('M4 and M5 on K', () => {
  it('M4: entries of the emitted lists and not live slot bindings at occurrences the journal does not name, counted per list per Solve', async () => {
    const lines: string[] = [];
    for (const scene of createCorpus()) {
      const { solves, differences } = await observeSolves(scene);
      expect(differences).toEqual([]);
      for (const { label, call, named } of solves) {
        if (!call.input.canonicalBindings?.previous) continue;
        const { view, instancesBySlot } = call.product!;
        const lists: Record<string, string[]> = {
          injects: view.injects.map(({ context }) => context.dataPath),
          resetInteraction: view.resetInteraction.map(({ context }) => context.dataPath),
          terminalSources: [...(view.terminalSources?.keys() ?? [])],
          loadTypes: [...(view.loadTypes?.keys() ?? [])],
          loadStrategies: [...(view.loadStrategies?.keys() ?? [])],
          notLiveSlots: call.frames
            .filter(({ isLive, slot }) => !isLive && instancesBySlot.get(slot) !== undefined)
            .map(({ pointer }) => pointer),
        };
        const counts = Object.entries(lists)
          .map(([list, pointers]) => [list, pointers.filter((pointer) => !named.has(pointer)).length] as const)
          .filter(([, count]) => count > 0);
        if (counts.length)
          lines.push(`${scene.name} ${label}: ${counts.map(([list, count]) => `${list} ${count}`).join(', ')}`);
      }
    }
    dumpObserved('M4', lines);
    expect(lines).toEqual(SECOND_REVIEW_FACTS.M4);
  });
});

describe('H2 the reader seeding test', () => {
  it('on K and a form without gates or formulas: in which Solves it is reached and what it answers, against the Solves where one of its conditions holds', async () => {
    const lines: string[] = [];
    const classes: Record<string, number> = {};
    for (const scene of [...createCorpus(), plainForm]) {
      const { solves, differences } = await observeSolves(scene);
      expect(differences).toEqual([]);
      for (const { label, call, seeds } of solves) {
        const { input } = call;
        const conditions = [
          !input.canonicalBindings?.previous && 'no previous',
          input.canonicalBindings?.isModeChanged && 'mode change',
          input.strategyOpenings?.size && 'openings',
          input.terminalSources?.size && 'terminal sources',
        ].filter(Boolean);
        const key = `${seeds.length > 0 ? 'reached' : 'not reached'}, ${conditions.length ? 'a condition holds' : 'no condition'}`;
        classes[key] = (classes[key] ?? 0) + 1;
        if (scene === plainForm || (conditions.length > 0) !== seeds.includes('nothing held'))
          lines.push(`${scene.name} ${label}: calls ${seeds.join(',') || 'none'}; conditions ${conditions.join(',') || 'none'}`);
      }
    }
    dumpObserved('H2', { classes, lines });
    expect({ classes, lines }).toEqual(SECOND_REVIEW_FACTS.H2);
  });
});
