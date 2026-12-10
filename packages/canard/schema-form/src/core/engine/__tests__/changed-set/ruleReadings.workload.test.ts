// The readings R1 to R8, R10 and R11 of the slice 6 rule (design-changed-set-slice-6-rule.md
// section 8), each run on the present code with judge W's comparison in every Solve. Every scene's
// facts are pinned whole in RULE_READING_FACTS; each verdict below asserts the values it names.
import { describe, expect, it, vi } from 'vitest';

import { createFailureScenes } from './fixtures/claims/createFailureScenes';
import { observeJournalOnly } from './fixtures/claims/observeJournalOnly';
import { RULE_READING_FACTS } from './fixtures/claims/ruleReadingPins';
import { createCorpus } from './fixtures/corpus/createCorpus';
import type { CorpusScene } from './fixtures/corpus/types';
import { createFindingScenes } from './fixtures/fullWalk/createFindingScenes';
import { createOtherFamilyScenes } from './fixtures/fullWalk/createOtherFamilyScenes';
import { createViewScenes } from './fixtures/fullWalk/createViewScenes';
import { type FrameCause } from './fixtures/fullWalk/observeCandidates';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';
import { prover, observeSolves, readOpening } from './fixtures/ruleReadings.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));
await vi.hoisted(() => import('./fixtures/claims/installClaimsProbe'));

/** The scenes of the journal-only premise pin, as journalOnlyPremise.test.ts lists them. */
const premiseScenes = (): CorpusScene[] => [
  ...createCorpus(),
  ...createViewScenes(),
  ...createOtherFamilyScenes([]),
  createFindingScenes().M3,
  createFailureScenes().modeChange,
];

describe('R4 the published predicate and walk order', () => {

  it('K, N1 to N9, S1 to S10, M3, P13 and the prover scenes: every Solve where two frames share a typed slot', async () => {
    const lines: string[] = [];
    for (const scene of [...premiseScenes(), ...Object.values(prover).map(({ scene: proverScene }) => proverScene)]) {
      const { solves, differences } = await observeSolves(scene);
      expect(differences).toEqual([]);
      for (const { label, call, named } of solves) {
        const bySlot = new Map<string, typeof call.frames>();
        for (const frame of call.frames) bySlot.set(frame.slot, [...(bySlot.get(frame.slot) ?? []), frame]);
        const previous = call.input.canonicalBindings?.previous?.fields;
        for (const [slot, frames] of bySlot)
          if (frames.length > 1)
            lines.push(`${scene.name} ${label} ${slot}: ${frames.map((frame) => {
              const live = frame.isLive ? [...call.product!.view.fields.values()].find((reading) => reading.slot === slot) : undefined;
              return `${frame.pointer} live ${frame.isLive} named ${named.has(frame.pointer)} binding at take ${frame.bindingAtTake ?? 'none'}${live ? ` reading #${live.instance} ${previous?.get(live.instance) === live ? 'kept' : 'new'}` : ''}`;
            }).join('; ')}`);
      }
    }
    const observed = { lines };
    dumpObserved('R4 shared slots', observed);
    expect(observed).toEqual(RULE_READING_FACTS['R4 shared slots']);
  });
});

describe('R6 an openingLoad on a field the projector did not recompute', () => {

  it('on K: every Solve with a carrier of an openingLoad or a loadProtection', async () => {
    const lines: string[] = [];
    for (const scene of createCorpus()) {
      const { solves, differences } = await observeSolves(scene);
      expect(differences).toEqual([]);
      for (const solve of solves) {
        const line = readOpening(solve);
        if (!line.includes('loadProtection none') || !line.endsWith('openingLoad computed - | openingLoad not computed -'))
          lines.push(`${scene.name} ${line}`);
      }
    }
    const observed = { lines };
    dumpObserved('R6 K', observed);
    expect(observed).toEqual(RULE_READING_FACTS['R6 K']);
  });
});

describe('R10 the frame rule, one cause dropped at a time', () => {
  it('the scenes of the premise pin whose changes outside differ from the whole rule', async () => {
    const causes: readonly FrameCause[] = ['lifetime', 'notLive', 'advanceValue', 'container', 'arrayLength', 'all'];
    const baseline = new Map<string, string[]>();
    for (const scene of premiseScenes()) {
      const { outside, differences } = await observeJournalOnly(scene);
      expect(differences).toEqual([]);
      baseline.set(scene.name, outside);
    }
    const red: Record<string, string[]> = {};
    for (const cause of causes) {
      red[cause] = [];
      for (const scene of premiseScenes()) {
        const { outside } = await observeJournalOnly(scene, false, cause);
        const added = outside.filter((line) => !baseline.get(scene.name)!.includes(line));
        if (added.length > 0) red[cause].push(`${scene.name}: ${added.join('; ')}`);
      }
    }
    dumpObserved('R10', red);
    expect(red).toEqual(RULE_READING_FACTS.R10);
  }, 480_000);
});
