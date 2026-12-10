// The claims of the second review of the one-rule design (H1, M2, M4, M5, M7, H2), each pinned on
// what the present code does, with judge W's comparison in every Solve except M7's measurement, which
// counts like viewVisits.scaling.test.ts (the measured operation only, no frozen walk; W runs on the same
// scale scenarios at 64 inside K).
import { describe, expect, it, vi } from 'vitest';

import { catchingThrow, thrown } from './fixtures/claims/createFailureScenes';
import { PROVER_FACTS } from './fixtures/claims/proverPins';
import { SECOND_REVIEW_FACTS } from './fixtures/claims/secondReviewPins';
import { mountForm } from './fixtures/corpus/mountForm';
import type { CorpusScene } from './fixtures/corpus/types';
import { writeAt } from './fixtures/corpus/writeAt';
import { createViewScenes } from './fixtures/fullWalk/createViewScenes';
import { type ViewCall } from './fixtures/fullWalk/fullWalkProbe';
import { observeFullWalk } from './fixtures/fullWalk/observeFullWalk';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';
import { readPointer } from './fixtures/journal/observeJournal';
import { observeSolves, countIterations } from './fixtures/secondReviewClaims.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));
await vi.hoisted(() => import('./fixtures/claims/installClaimsProbe'));

/** Throws below 2, so a declaration fails, then succeeds with the value it held. */
const check = (value: number) => {
  if (value < 2) throw new Error('below 2');
  return value;
};

/** H1: a formula and a flag that fail at one write and succeed with an unchanged result at the next. */
const H1_SCENES: Readonly<Record<string, CorpusScene>> = {
  formula: {
    name: 'H1 formula: d fails, then succeeds with its held value',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            a: { type: 'number' },
            d: { type: 'number', controls: { derived: '@.check(../a)' } },
          },
        },
        { a: 2 },
        { check },
      ),
    steps: [catchingThrow(writeAt('/a', 0)), catchingThrow(writeAt('/a', 2))],
  },
  flag: {
    name: 'H1 flag: the visible flag of f fails, then succeeds with its held result',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            a: { type: 'number' },
            f: { type: 'string', controls: { visible: '@.check(../a) > 0' } },
          },
        },
        { a: 2, f: 'f' },
        { check },
      ),
    steps: [catchingThrow(writeAt('/a', 0)), catchingThrow(writeAt('/a', 2))],
  },
};

/** The pointer of each lifetime of a Solve's view and of its preceding view. */
const pointerOf = (call: ViewCall, instance: number) => {
  const reading = call.product!.view.fields.get(instance) ?? call.input.canonicalBindings?.previous?.fields.get(instance);
  return reading ? readPointer(reading) : `#${instance}`;
};

describe('H1 instancesByPath at a host the journal does not name', () => {
  it.each(Object.keys(H1_SCENES))('%s', async (name) => {
    thrown.length = 0;
    const pointer = name === 'formula' ? '/d' : '/f';
    const { solves, differences } = await observeSolves(H1_SCENES[name]);
    expect(differences).toEqual([]);
    const facts = {
      thrown: [...thrown],
      solves: solves.map(({ label, call, named, evaluations, flagHosts }) => {
        const instance = call.product!.instancesByPath.get(pointer);
        return [
          label,
          `${pointer} named ${named.has(pointer)}`,
          `instancesByPath ${instance ?? 'none'}`,
          `evaluations at ${pointer}: ${(evaluations ?? [])
            .filter((evaluation) => pointerOf(call, evaluation.instance) === pointer)
            .map(({ declaration, hasError }) => `${declaration} error ${hasError}`).join('; ') || 'none'}`,
          `flag hosts ${(flagHosts ?? []).join(',') || 'none'}`,
        ].join(' | ');
      }),
    };
    dumpObserved(`H1 ${name}`, facts);
    expect(facts).toEqual(SECOND_REVIEW_FACTS[`H1 ${name}`]);
  });
});

describe('M2 a held register cell read through the register prefix', () => {
  it('the derived advance differs between the Solve that evaluated the cell and the next Solve, which pushes none; the reading is kept (prover scenes 2c and 4b)', () => {
    const facts = PROVER_FACTS as Record<string, Record<string, { derivedAdvance: string[]; detail: string[]; evaluations: string[] }>>;
    expect(facts['2c']['1 /a <- 2 solve 1'].derivedAdvance).toEqual(['/d value 2']);
    expect(facts['2c']['2 /b <- 1 solve 1'].derivedAdvance).toEqual([]);
    expect(facts['2c']['2 /b <- 1 solve 1'].detail).toContain('/d reading kept');
    expect(facts['4b']['load solve 1'].derivedAdvance).toEqual(['/x value 0', '/y value 0', '/list value [1]']);
    expect(facts['4b']['1 /n <- 2 solve 1'].derivedAdvance).toEqual(['/list value [1,2,3]']);
    expect(facts['4b']['1 /n <- 2 solve 1'].evaluations.filter((line) => line.startsWith('/x') || line.startsWith('/y'))).toEqual([]);
    expect(facts['4b']['1 /n <- 2 solve 1'].detail).toContain('/x reading kept');
  });
});

describe('M7 the loop over previouslyLiveInstances after the walk', () => {
  it('sees the loop where it must run: two gated fields with derived keys leave in one Solve (N5)', async () => {
    const counts = { runs: 0, keys: 0 };
    const scene = createViewScenes().find(({ name }) => name.startsWith('N5'))!;
    const { differences } = await observeFullWalk(scene, {
      onViewStart: ({ input }) => countIterations(input.previouslyLiveInstances, counts),
      inspect: ({ input }) => {
        Reflect.deleteProperty(input.previouslyLiveInstances, Symbol.iterator);
      },
    });
    expect(differences).toEqual([]);
    dumpObserved('M7 N5', counts);
    expect(counts).toEqual(SECOND_REVIEW_FACTS['M7 N5']);
    expect(counts.runs).toBeGreaterThan(0);
  });
});

// Each claim below reads the pinned facts; the tests above prove the pins equal the present run.
const facts = SECOND_REVIEW_FACTS as {
  readonly 'H1 formula': { readonly solves: string[] };
  readonly 'H1 flag': { readonly solves: string[] };
  readonly 'H1 K': { readonly lines: string[] };
  readonly M4: readonly string[];
  readonly M5: { readonly lines: string[] };
  readonly M7: Record<string, Record<string, { runs: number }>>;
  readonly H2: { readonly classes: Record<string, number> };
};

describe('the second review claims', () => {
  it('refutes the claim (H1, formula): the re-evaluated formula host /d is named by the journal in every Solve; the Solve that succeeds with the held value reports no evaluation at /d', () => {
    for (const line of facts['H1 formula'].solves) expect(line).toContain('/d named true | instancesByPath 2');
    expect(facts['H1 formula'].solves[2]).toContain('evaluations at /d: none');
  });

  // Under decisions.md "Flags are computed only when what they read changed", a flag result is a
  // register: its failure deletes it and its recovery writes it, and both name /f in the journal.
  it('refutes the claim (H1, flag): the flag host /f is named by the journal when its flag fails and when it recovers, so the error and its clearing are reported', () => {
    expect(facts['H1 flag'].solves.slice(1)).toEqual([
      '1 /a <- 0 solve 1 | /f named true | instancesByPath 2 | evaluations at /f: #/properties/f/controls/visible error true | flag hosts /f',
      '2 /a <- 2 solve 1 | /f named true | instancesByPath 2 | evaluations at /f: #/properties/f/controls/visible error false | flag hosts /f',
    ]);
    // D140: a called flag is an outcome at its host, so each line's two lists are equal.
    expect(facts['H1 K'].lines.every((line) => {
      const [, outcomes, hosts] = /outcomes (.*); flag hosts (.*)$/.exec(line) ?? [];
      return outcomes !== undefined && outcomes === hosts;
    })).toBe(true);
  });

  it('confirms the claim (M4): on K some injects, resets, terminal sources, loadTypes and loadStrategies sit at occurrences the journal does not name; no not live slot binding does', () => {
    expect(facts.M4.some((line) => line.includes('injects'))).toBe(true);
    expect(facts.M4.some((line) => line.includes('resetInteraction'))).toBe(true);
    expect(facts.M4.some((line) => line.includes('terminalSources'))).toBe(true);
    expect(facts.M4.some((line) => line.includes('loadTypes'))).toBe(true);
    expect(facts.M4.filter((line) => line.includes('notLiveSlots'))).toEqual([]);
  });

  it('confirms the claim (M5): previous is undefined while previouslyLiveInstances is not empty only in the Solves after a failed Solve, never on K', () => {
    expect(facts.M5.lines.map((line) => line.slice(0, 2))).toEqual(['F ', 'F ', 'F2', 'F2']);
  });

  it('refutes the claim (M7): on every scale row at 64, 256 and 1,024 the loop after the walk never runs today', () => {
    for (const sizes of Object.values(facts.M7))
      for (const { runs } of Object.values(sizes)) expect(runs).toBe(0);
  });

  // D140: a form with string flags and no gate or formula now has a relation, so seeding reaches 3 more Solves.
  it('confirms the claim (H2): the seeding test is not reached in 167 Solves of K and the plain form that meet none of its conditions, nor in 42 that meet one; it answers seeds in 2 Solves with an opening', () => {
    expect(facts.H2.classes).toEqual({
      'not reached, a condition holds': 42,
      'reached, no condition': 43,
      'not reached, no condition': 167,
      'reached, a condition holds': 2,
    });
  });
});
