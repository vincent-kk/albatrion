// The designer's refutation scenes 1 and 3 to 6 (section 6 of the one-rule design), each pinned on
// what the present code does, with judge W's comparison running in every Solve. Scene 2 (emitters as
// alpha and beta) is the journal-only premise pin of journalOnlyPremise.test.ts; scene 7 needs S2.
import { describe, expect, it, vi } from 'vitest';

import { WriteOption } from '../../types/value';
import { DESIGNER_FACTS } from './fixtures/claims/designerPins';
import { type JournalAtStart, listViewChanges } from './fixtures/claims/listViewChanges';
import { createCorpus } from './fixtures/corpus/createCorpus';
import { mountForm } from './fixtures/corpus/mountForm';
import type { CorpusScene, CorpusStep } from './fixtures/corpus/types';
import { writeAt } from './fixtures/corpus/writeAt';
import { createViewScenes } from './fixtures/fullWalk/createViewScenes';
import type { ViewCall } from './fixtures/fullWalk/fullWalkProbe';
import { observeFullWalk } from './fixtures/fullWalk/observeFullWalk';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';
import { readPointer } from './fixtures/journal/observeJournal';
import { isSameContent } from './fixtures/readings/isSameContent';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

/** Errors the scene's writes threw, by step label, read by scene 3's facts. */
const thrown: string[] = [];

/** A step whose throw is recorded instead of ending the scene. */
const catchingThrow = ([label, run]: CorpusStep): CorpusStep => [
  label,
  (root) => {
    try {
      run(root);
    } catch (error) {
      thrown.push(`${label} threw ${error instanceof Error ? error.message : String(error)}`);
    }
  },
];

/** Throws below 2, so the formula fails, fails again, then succeeds. */
const check = (value: number) => {
  if (value < 2) throw new Error('below 2');
  return value;
};

const SCENES: Readonly<Record<string, CorpusScene>> = {
  1: {
    name: '1 the register gap: automatic writes off, a <- 5, then a <- 6',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            a: { type: 'number' },
            d: { type: 'number', controls: { derived: '../a' } },
          },
        },
        { a: 1 },
      ),
    steps: [
      writeAt('/a', 5, WriteOption.DisableAutomaticWrites),
      writeAt('/a', 6, WriteOption.DisableAutomaticWrites),
    ],
  },
  3: {
    name: '3 a derived that throws, throws again after its dependency changes, then succeeds',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            a: { type: 'number' },
            d: { type: 'number', controls: { derived: '@.check(../a)' } },
            e: { type: 'number', controls: { derived: '(../d ?? 0) + 1' } },
            o: { type: 'string' },
          },
        },
        { a: 2, o: 'o' },
        { check },
      ),
    steps: [catchingThrow(writeAt('/a', 0)), catchingThrow(writeAt('/a', 1)), catchingThrow(writeAt('/a', 3))],
  },
  5: {
    name: '5 a live field with a value is gated off, then an unrelated field is written',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            on: { type: 'boolean' },
            u: { type: 'string' },
            f: { type: 'string', controls: { active: '../on' } },
          },
        },
        { on: true, u: '', f: 'v' },
      ),
    steps: [writeAt('/on', false), writeAt('/u', 'x'), writeAt('/u', 'y')],
  },
};

/** Per Solve: the changes of the view against the journal, and the scene's own facts. */
async function observeScene(scene: CorpusScene, read?: (call: ViewCall) => string[]) {
  const solves: Record<string, string[]> = {};
  let journal: JournalAtStart = { computed: new Set(), registerTargets: new Set() };
  const { differences } = await observeFullWalk(scene, {
    onViewStart: (call) => {
      void call.solution.root.output;
      journal = { computed: new Set(call.journal?.computed), registerTargets: new Set(call.journal?.registerTargets) };
    },
    inspect: (call, label) => {
      solves[label] = [
        ...call.product!.derivedAdvance.map(({ instance }) => `derived advance at #${instance}`),
        ...listViewChanges(call, journal),
        ...(read?.(call) ?? []),
      ];
    },
  });
  return { solves, differences };
}

/** The slot of `/f` and what `instancesBySlot` answers for it after the view, with the journal's naming of `/f`. */
let slotOfF: string | undefined;
const readSlotOfF = (call: ViewCall) => {
  for (const reading of call.product!.view.fields.values())
    if (readPointer(reading) === '/f') slotOfF = reading.slot;
  if (slotOfF === undefined) return ['/f no slot'];
  return [
    `/f instancesBySlot ${call.product!.instancesBySlot.get(slotOfF) ?? 'none'}`,
    `/f live ${[...call.product!.view.fields.values()].some((reading) => readPointer(reading) === '/f')}`,
    `/f in computed ${call.journal?.computed.has('/f') === true}`,
    `/f frames ${call.frames.filter(({ pointer }) => pointer === '/f').map(({ isLive }) => (isLive ? 'live' : 'not live')).join(',') || 'none'}`,
  ];
};

/** The register of every formula field after the Solve: pointer, value and error status. */
const readRegisterErrors = (call: ViewCall) =>
  [...call.product!.view.fields.values()].flatMap((reading) => {
    const register = reading.slot === undefined ? undefined : call.solution.computed.get(reading.slot);
    return register
      ? [`${readPointer(reading)} register value ${JSON.stringify(register.value)} error ${Boolean(register.evaluation?.error)}`]
      : [];
  });

describe('the designer scenes 1, 3 and 5 on the present code, W in every Solve', () => {
  it.each(Object.keys(SCENES))('scene %s', async (number) => {
    slotOfF = undefined;
    thrown.length = 0;
    const observed = await observeScene(SCENES[number], number === '5' ? readSlotOfF : readRegisterErrors);
    const facts = { solves: observed.solves, thrown: [...thrown] };
    dumpObserved(number, facts);
    expect(observed.differences).toEqual([]);
    expect(facts).toEqual(DESIGNER_FACTS[number]);
  });
});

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

// Each claim below reads the pinned facts; the tests above prove the pins equal the present run.
const facts = DESIGNER_FACTS as {
  readonly 1: { readonly solves: Record<string, string[]> };
  readonly 3: { readonly solves: Record<string, string[]>; readonly thrown: string[] };
  readonly 4: { readonly solves: number; readonly lines: string[] };
  readonly 5: { readonly solves: Record<string, string[]> };
  readonly 6: readonly string[];
};

describe('the designer claims', () => {
  it('refutes the claim (scene 1): at both writes with automatic writes off, /d pushes its derived advance and is inside computed and registerTargets', () => {
    for (const label of ['1 /a <- 5 option 4 solve 1', '2 /a <- 6 option 4 solve 1']) {
      expect(facts[1].solves[label]).toContain('derived advance at #2');
      expect(facts[1].solves[label]).toContain('/d reading same, derived advance; register true; journal computed,registerTargets');
    }
  });

  it('confirms the claim (scene 3): while the formula throws and when it recovers, every changed occurrence without a register is in the journal', () => {
    expect(facts[3].thrown).toEqual([
      '/a <- 0 threw Derive expression failed at #/properties/d/controls/derived',
      '/a <- 1 threw Derive expression failed at #/properties/d/controls/derived',
    ]);
    for (const lines of Object.values(facts[3].solves))
      expect(lines.filter((line) => line.includes('; register false; journal -'))).toEqual([]);
    expect(facts[3].solves['1 /a <- 0 solve 1']).toContain('/d register value 2 error true');
  });

  it('confirms the claim (scene 4): on K every Solve has previouslyLiveInstances equal to the keys of canonicalBindings.previous.fields', () => {
    expect(facts[4]).toEqual({ solves: 250, lines: [] });
  });

  it('refutes the claim (scene 5): the gated-off /f takes a new lifetime in every unrelated Solve, but the journal names it each time', () => {
    const lines = facts[5].solves;
    expect(lines['1 /on <- false solve 1']).toContain('/f instancesBySlot 3');
    expect(lines['2 /u <- "x" solve 1']).toContain('/f instancesBySlot 4');
    expect(lines['3 /u <- "y" solve 1']).toContain('/f instancesBySlot 5');
    for (const label of ['1 /on <- false solve 1', '2 /u <- "x" solve 1', '3 /u <- "y" solve 1']) {
      expect(lines[label]).toContain('/f in computed true');
      expect(lines[label]).toContain('/f live false');
    }
  });

  it('confirms the claim (scene 6): on K, N8 and N9 no live occurrence outside the journal changes its output or localOutput', () => {
    expect(facts[6]).toEqual([]);
  });
});
