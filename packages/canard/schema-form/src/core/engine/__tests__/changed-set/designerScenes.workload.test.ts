// The designer's refutation scenes 1 and 3 to 6 (section 6 of the one-rule design), each pinned on
// what the present code does, with judge W's comparison running in every Solve. Scene 2 (emitters as
// alpha and beta) is the journal-only premise pin of journalOnlyPremise.test.ts; scene 7 needs S2.
import { describe, expect, it, vi } from 'vitest';

import { DESIGNER_FACTS } from './fixtures/claims/designerPins';
import { type JournalAtStart } from './fixtures/claims/listViewChanges';
import { createCorpus } from './fixtures/corpus/createCorpus';
import { createViewScenes } from './fixtures/fullWalk/createViewScenes';
import { observeFullWalk } from './fixtures/fullWalk/observeFullWalk';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';
import { readPointer } from './fixtures/journal/observeJournal';
import { isSameContent } from './fixtures/readings/isSameContent';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

describe('scenes 4 and 6 on K, N8 and N9', () => {
  /** K, then N8 and N9 of the view scenes. */
  const scenes = [
    ...createCorpus(),
    ...createViewScenes().filter(({ name }) => name.startsWith('N8') || name.startsWith('N9')),
  ];

  it('scene 4: lists every Solve whose previouslyLiveInstances is not the key set of canonicalBindings.previous.fields, with input.load', async () => {
    const lines: string[] = [];
    let solves = 0;
    for (const scene of scenes.slice(0, -2)) {
      const { differences } = await observeFullWalk(scene, {
        inspect: ({ input }, label) => {
          solves++;
          const previous = input.canonicalBindings?.previous?.fields;
          const keys = previous ? [...previous.keys()] : [];
          const live = [...input.previouslyLiveInstances];
          const isSame = keys.length === live.length && keys.every((key) => input.previouslyLiveInstances.has(key));
          if (!isSame)
            lines.push(`${scene.name} ${label}: previous ${previous ? keys.length : 'undefined'}, previouslyLive ${live.length}, load ${input.load !== undefined}`);
        },
      });
      expect(differences).toEqual([]);
    }
    dumpObserved('4', { solves, lines });
    expect({ solves, lines }).toEqual(DESIGNER_FACTS[4]);
  });

  it('scene 6: lists every live occurrence outside the journal whose output or localOutput differs from the held one', async () => {
    const lines: string[] = [];
    for (const scene of scenes) {
      let journal: JournalAtStart = { computed: new Set(), registerTargets: new Set() };
      const { differences } = await observeFullWalk(scene, {
        onViewStart: (call) => {
          void call.solution.root.output;
          journal = { computed: new Set(call.journal?.computed), registerTargets: new Set(call.journal?.registerTargets) };
        },
        inspect: (call, label) => {
          const previous = call.input.canonicalBindings?.previous?.fields;
          if (!previous) return;
          for (const [instance, reading] of call.product!.view.fields) {
            const pointer = readPointer(reading);
            const before = previous.get(instance);
            if (!before || journal.computed.has(pointer) || journal.registerTargets.has(pointer)) continue;
            const members = (['output', 'localOutput'] as const).filter((member) => !isSameContent(before[member], reading[member]));
            if (members.length === 0) continue;
            const parent = reading.parent === undefined ? undefined : call.product!.view.fields.get(reading.parent);
            const heldParent = reading.parent === undefined ? undefined : previous.get(reading.parent);
            const isContainer = (value: unknown) => typeof value === 'object' && value !== null;
            const shorter = Array.isArray(parent?.output) && Array.isArray(heldParent?.output)
              ? Math.min(parent.output.length, heldParent.output.length) : undefined;
            lines.push(`${scene.name} ${label}: ${pointer} ${members.join(',')}; parent container both ${isContainer(parent?.output) && isContainer(heldParent?.output)}; shorter length ${shorter ?? '-'}`);
          }
        },
      });
      expect(differences).toEqual([]);
    }
    dumpObserved('6', lines);
    expect(lines).toEqual(DESIGNER_FACTS[6]);
  });
});
