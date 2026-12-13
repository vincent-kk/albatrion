// The claims of the second review of the one-rule design (H1, M2, M4, M5, M7, H2), each pinned on
// what the present code does, with judge W's comparison in every Solve except M7's measurement, which
// counts like viewVisits.test.ts (the measured operation only, no frozen walk; W runs on the same
// scale scenarios at 64 inside K).
import { describe, expect, it, vi } from 'vitest';

import { prepareScenario } from '../scale-table/fixtures/scenarios/prepareScenario';
import { scenarios } from '../scale-table/fixtures/scenarios/scenarios';
import { sourceEngine } from '../scale-table/fixtures/sourceEngine';
import { armClaimsProbe, disarmClaimsProbe } from './fixtures/claims/claimsProbe';
import { catchingThrow, createFailureScenes, thrown } from './fixtures/claims/createFailureScenes';
import { PROVER_FACTS } from './fixtures/claims/proverPins';
import { SECOND_REVIEW_FACTS } from './fixtures/claims/secondReviewPins';
import { createCorpus } from './fixtures/corpus/createCorpus';
import { mountForm } from './fixtures/corpus/mountForm';
import type { CorpusScene } from './fixtures/corpus/types';
import { writeAt } from './fixtures/corpus/writeAt';
import { createViewScenes } from './fixtures/fullWalk/createViewScenes';
import { disarmFullWalkProbe, fullWalkProbe, type ViewCall } from './fixtures/fullWalk/fullWalkProbe';
import { observeFullWalk } from './fixtures/fullWalk/observeFullWalk';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';
import { readPointer } from './fixtures/journal/observeJournal';
import { engineProbe } from './fixtures/probe/engineProbe';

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

/** One Solve's journal at view start, its view call, and what the Solve returned and seeded. */
interface ObservedSolve {
  readonly label: string;
  readonly call: ViewCall;
  readonly named: ReadonlySet<string>;
  readonly seeds: string[];
  evaluations?: readonly { instance: number; declaration: string; hasError: boolean }[];
  flagHosts?: readonly string[];
}

/** Run a scene with W, the engine probe and the claims probe; return each Solve's record. */
async function observeSolves(scene: CorpusScene): Promise<{ solves: ObservedSolve[]; differences: string[] }> {
  const lists = armClaimsProbe();
  const solves: ObservedSolve[] = [];
  let named: ReadonlySet<string> = new Set();
  engineProbe.onSolve = ({ result, flagHosts }) => {
    const last = solves[solves.length - 1];
    if (!last) return;
    last.evaluations = result.evaluations.map(({ instance, declaration, error }) => ({
      instance,
      declaration: String(declaration),
      hasError: error !== undefined,
    }));
    last.flagHosts = [...flagHosts];
  };
  try {
    const { differences } = await observeFullWalk(scene, {
      onViewStart: (call) => {
        void call.solution.root.output;
        named = new Set([...(call.journal?.computed ?? []), ...(call.journal?.registerTargets ?? [])]);
      },
      inspect: (call, label) => {
        solves.push({ label, call, named, seeds: lists.seeds.splice(0) });
      },
    });
    return { solves, differences };
  } finally {
    engineProbe.onSolve = undefined;
    disarmClaimsProbe();
  }
}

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

  it('M5: every Solve whose canonicalBindings.previous is undefined while previouslyLiveInstances is not empty, on K and the failing scenes, with its step', async () => {
    const { failure, transientFailure } = createFailureScenes();
    const lines: string[] = [];
    thrown.length = 0;
    for (const scene of [...createCorpus(), failure, transientFailure]) {
      const { solves, differences } = await observeSolves(scene);
      expect(differences).toEqual([]);
      for (const { label, call } of solves)
        if (!call.input.canonicalBindings?.previous && call.input.previouslyLiveInstances.size > 0)
          lines.push(`${scene.name} ${label}: previously live ${call.input.previouslyLiveInstances.size}, load ${call.input.load !== undefined}`);
    }
    const facts = { lines, thrown: [...thrown] };
    dumpObserved('M5', facts);
    expect(facts).toEqual(SECOND_REVIEW_FACTS.M5);
  });
});

/**
 * Count, while the product walk runs, each iteration of a Set and the keys it yields, through an
 * own iterator that shadows the prototype's until the view returns.
 * @param set - The Solve input's previouslyLiveInstances
 * @param counts - Receives the runs and the keys
 */
function countIterations(set: ReadonlySet<number>, counts: { runs: number; keys: number }): void {
  const iterate = Reflect.get(Object.getPrototypeOf(set), Symbol.iterator) as (this: ReadonlySet<number>) => Iterator<number>;
  Object.defineProperty(set, Symbol.iterator, {
    configurable: true,
    value(this: ReadonlySet<number>) {
      const iterator = iterate.call(this);
      if (!fullWalkProbe.frames) return iterator;
      counts.runs++;
      return {
        next: () => {
          const step = iterator.next();
          if (!step.done) counts.keys++;
          return step;
        },
        [Symbol.iterator]() {
          return this;
        },
      };
    },
  });
}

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

  it('counts, per measured scale operation at 64, 256 and 1,024, the Solves, the loop runs and the keys it iterates', () => {
    const observed: Record<string, Record<number, { solves: number; runs: number; keys: number; previouslyLive: number }>> = {};
    for (const [name, createScenario] of Object.entries(scenarios))
      for (const size of [64, 256, 1024]) {
        const counts = { solves: 0, runs: 0, keys: 0, previouslyLive: 0 };
        let isMeasuring = false;
        fullWalkProbe.runsFrozenWalk = false;
        fullWalkProbe.onViewStart = ({ input }) => {
          if (!isMeasuring) return;
          counts.solves++;
          counts.previouslyLive += input.previouslyLiveInstances.size;
          countIterations(input.previouslyLiveInstances, counts);
        };
        fullWalkProbe.onView = ({ input }) => {
          Reflect.deleteProperty(input.previouslyLiveInstances, Symbol.iterator);
        };
        try {
          const run = prepareScenario(createScenario(size), sourceEngine);
          isMeasuring = true;
          run();
        } finally {
          disarmFullWalkProbe();
        }
        (observed[name] ??= {})[size] = counts;
      }
    dumpObserved('M7', observed);
    expect(observed).toEqual(SECOND_REVIEW_FACTS.M7);
  }, 300_000);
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
