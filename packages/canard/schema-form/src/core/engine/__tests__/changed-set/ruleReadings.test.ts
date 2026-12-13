// The readings R1 to R8, R10 and R11 of the slice 6 rule (design-changed-set-slice-6-rule.md
// section 8), each run on the present code with judge W's comparison in every Solve. Every scene's
// facts are pinned whole in RULE_READING_FACTS; each verdict below asserts the values it names.
import { describe, expect, it, vi } from 'vitest';

import type { ProjectedField } from '../../settle/solve/types/projectedField';
import { createFailureScenes, thrown } from './fixtures/claims/createFailureScenes';
import { createProverScenes } from './fixtures/claims/createProverScenes';
import { createRuleReadingScenes } from './fixtures/claims/createRuleReadingScenes';
import { readClaimDetail, readSlotPointers } from './fixtures/claims/observeClaims';
import { observeJournalOnly } from './fixtures/claims/observeJournalOnly';
import { RULE_READING_FACTS } from './fixtures/claims/ruleReadingPins';
import { createCorpus } from './fixtures/corpus/createCorpus';
import type { CorpusScene } from './fixtures/corpus/types';
import { createFindingScenes } from './fixtures/fullWalk/createFindingScenes';
import { createOtherFamilyScenes } from './fixtures/fullWalk/createOtherFamilyScenes';
import { createViewScenes } from './fixtures/fullWalk/createViewScenes';
import { readProductFlagEvaluations } from './fixtures/fullWalk/readProductFlagEvaluations';
import { type FrameCause, readReached } from './fixtures/fullWalk/observeCandidates';
import type { ViewCall } from './fixtures/fullWalk/fullWalkProbe';
import { observeFullWalk } from './fixtures/fullWalk/observeFullWalk';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';
import { readPointer } from './fixtures/journal/observeJournal';
import { engineProbe } from './fixtures/probe/engineProbe';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));
await vi.hoisted(() => import('./fixtures/claims/installClaimsProbe'));

const scenes = createRuleReadingScenes();
const prover = createProverScenes();
/** One Solve: its view call, the pointers the journal names and the projected fields computed, both when the view starts. */
interface ReadingSolve {
  readonly label: string;
  readonly call: ViewCall;
  readonly named: ReadonlySet<string>;
  readonly computed: ReadonlySet<object>;
}

/** Run a scene with W; return each Solve's record. */
async function observeSolves(scene: CorpusScene): Promise<{ solves: ReadingSolve[]; differences: string[] }> {
  const solves: ReadingSolve[] = [];
  let named: ReadonlySet<string> = new Set();
  let computed: ReadonlySet<object> = new Set();
  const { differences } = await observeFullWalk(scene, {
    onViewStart: (call) => {
      void call.solution.root.output;
      named = new Set([...(call.journal?.computed ?? []), ...(call.journal?.registerTargets ?? [])]);
      computed = new Set(engineProbe.computed ?? []);
    },
    inspect: (call, label) => solves.push({ label, call, named, computed }),
  });
  return { solves, differences };
}

/** The scenes of the journal-only premise pin, as journalOnlyPremise.test.ts lists them. */
const premiseScenes = (): CorpusScene[] => [
  ...createCorpus(),
  ...createViewScenes(),
  ...createOtherFamilyScenes([]),
  createFindingScenes().M3,
  createFailureScenes().modeChange,
];

/** Every projected field of a solution, in pre-order. */
function readProjected(root: ProjectedField): ProjectedField[] {
  const fields: ProjectedField[] = [];
  const stack = [root];
  while (stack.length > 0) {
    const field = stack.pop()!;
    fields.push(field);
    for (let index = field.children.length - 1; index >= 0; index--) stack.push(field.children[index]);
  }
  return fields;
}

/** The pointer of a lifetime in a Solve's view or its preceding view. */
const pointerOf = (call: ViewCall, instance: number) => {
  const reading = call.product!.view.fields.get(instance) ?? call.input.canonicalBindings?.previous?.fields.get(instance);
  return reading ? readPointer(reading) : `#${instance}`;
};

/** Demands and charges of one Solve, each with whether its slot had a lifetime in the preceding view. */
function readDemands(call: ViewCall, named: ReadonlySet<string>): string[] {
  const slots = readSlotPointers(call);
  const heldSlots = new Set([...(call.input.canonicalBindings?.previous?.fields.values() ?? [])].map(({ slot }) => slot));
  const frameIndex = (slot: string) => call.frames.findIndex((frame) => frame.slot === slot);
  const lines: string[] = [];
  for (const [slot, demand] of call.solution.demands ?? [])
    lines.push(`demand ${slots.get(slot) ?? slot} held ${heldSlots.has(slot)} named ${named.has(slots.get(slot) ?? '')} owner ${slots.get(demand.ownerSlot) ?? demand.ownerSlot} owner frame first ${frameIndex(demand.ownerSlot) <= frameIndex(slot)}`);
  for (const advance of call.product!.lineageAdvances)
    if (advance.kind === 'charged') lines.push(`charged owner ${pointerOf(call, advance.demand.instance)}`);
  return lines;
}

describe('R1 every event is emitted at an occurrence the journal or the frame rule names', () => {
  it.each(['5c', 'R1'])('scene %s: the journal-only classification and every demand and charge', async (key) => {
    const scene = key === 'R1' ? scenes.R1 : prover[key].scene;
    const journalOnly = await observeJournalOnly(scene);
    expect(journalOnly.differences).toEqual([]);
    const { solves, differences } = await observeSolves(scene);
    expect(differences).toEqual([]);
    const observed = {
      classification: [
        `held ${journalOnly.heldSolves} changed ${journalOnly.changed} ${Object.entries(journalOnly.counts).map(([name, count]) => `${name} ${count}`).join(' ')}`,
        ...journalOnly.outside,
      ],
      demands: solves.flatMap(({ label, call, named }) => readDemands(call, named).map((line) => `${label} ${line}`)),
    };
    dumpObserved(`R1 ${key}`, observed);
    expect(observed).toEqual(RULE_READING_FACTS[`R1 ${key}`]);
  });
});

describe('R2 a flag whose control host is an ancestor', () => {
  it.each(['R2', 'R2b'])('%s: what the path table answers at the host and what the flag pass reports', async (key) => {
    const { solves, differences } = await observeSolves(scenes[key]);
    expect(differences).toEqual([]);
    const observed = {
      solves: solves.map(({ label, call, named }) => {
        const product = call.product!;
        const box = key === 'R2' ? '/box' : '/outer/box';
        const f = [...product.view.fields.values()].find((reading) => readPointer(reading) === `${box}/f`);
        return [
          label,
          `${box} named ${named.has(box)}`,
          `${box}/f named ${named.has(`${box}/f`)}`,
          `instancesByPath ${box} ${product.instancesByPath.get(box) ?? 'none'}`,
          `flag evaluations ${readProductFlagEvaluations(call, product).map(({ declaration, instance, error }) => `${String(declaration)} at ${pointerOf(call, instance)} error ${error !== undefined}`).join('; ') || 'none'}`,
          `${box}/f visible ${f?.flags.visible}`,
        ].join(' | ');
      }),
    };
    dumpObserved(key, observed);
    expect(observed).toEqual(RULE_READING_FACTS[key]);
  });
});

describe('R3 a not live occurrence across the Solves of one operation', () => {
  it('the binding of /g in each Solve and whether its row source carries the lifetime', async () => {
    const { solves, differences } = await observeSolves(scenes.R3);
    expect(differences).toEqual([]);
    const observed = {
      solves: solves.map(({ label, call, named }) => {
        const g = readProjected(call.solution.root).filter(({ pointer }) => pointer === '/g');
        const frames = call.frames.filter(({ pointer }) => pointer === '/g');
        return [
          label,
          `/g named ${named.has('/g')}`,
          ...g.map((field) => `occurrence live ${field.isLive} source.instance ${field.source.instance ?? 'none'} instancesBySlot.get ${call.product!.instancesBySlot.get(field.source.slot) ?? 'none'}`),
          ...frames.map((frame) => `frame canAllocate ${frame.canAllocate} binding at take ${frame.bindingAtTake ?? 'none'}`),
        ].join(' | ');
      }),
    };
    dumpObserved('R3', observed);
    expect(observed).toEqual(RULE_READING_FACTS.R3);
  });
});

describe('R4 the published predicate and walk order', () => {
  it("prover scene 6: the not live property '0' and the live item 0 share /m/0; what the earlier one reads", async () => {
    const { solves, differences } = await observeSolves(prover['6'].scene);
    expect(differences).toEqual([]);
    const observed = {
      solves: solves.map(({ label, call, named }) => {
        const previous = call.input.canonicalBindings?.previous?.fields;
        const occurrences = readProjected(call.solution.root).filter(({ pointer }) => pointer === '/m/0');
        const live = [...call.product!.view.fields.values()].find((reading) => readPointer(reading) === '/m/0');
        return [
          label,
          `/m/0 named ${named.has('/m/0')}`,
          ...occurrences.map((field) => `occurrence live ${field.isLive} slot ${field.source.slot} source.instance ${field.source.instance ?? 'none'}`),
          ...call.frames.filter(({ pointer }) => pointer === '/m/0').map((frame) =>
            `frame live ${frame.isLive} slot ${frame.slot} binding at take ${frame.bindingAtTake ?? 'none'}`),
          `instancesBySlot.get after ${occurrences.map((field) => call.product!.instancesBySlot.get(field.source.slot) ?? 'none').join(',')}`,
          `live reading ${live ? `#${live.instance} ${previous?.get(live.instance) === live ? 'kept' : 'new'}` : 'none'}`,
        ].join(' | ');
      }),
    };
    dumpObserved('R4', observed);
    expect(observed).toEqual(RULE_READING_FACTS.R4);
  });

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

describe('R5 a formula that never succeeded, then an unrelated write', () => {
  it('whether /d is named and which members of its reading differ', async () => {
    thrown.length = 0;
    const { solves, differences } = await observeSolves(scenes.R5);
    expect(differences).toEqual([]);
    const observed = {
      thrown: [...thrown],
      solves: solves.map(({ label, call, named }) => {
        const slots = readSlotPointers(call);
        const d = [...call.product!.view.fields.values()].find((reading) => readPointer(reading) === '/d');
        const register = d?.slot ? call.solution.computed.get(d.slot) : undefined;
        return [
          label,
          `/d named ${named.has('/d')}`,
          `register evaluation ${register ? register.evaluation !== undefined : 'none'}`,
          `settings ${JSON.stringify(d?.settings ?? null)}`,
          ...readClaimDetail(call, ['/d'], slots, []).filter((line) => line.startsWith('/d')),
        ].join(' | ');
      }),
    };
    dumpObserved('R5', observed);
    expect(observed).toEqual(RULE_READING_FACTS.R5);
  });
});

/** The opening facts of one Solve: loadProtection, the load lists and every carrier of an openingLoad. */
function readOpening({ label, call, computed }: ReadingSolve): string {
  const { view } = call.product!;
  const carriers = readProjected(call.solution.root).filter((field) => field.openingLoad !== undefined);
  return [
    label,
    `loadProtection ${view.loadProtection ? JSON.stringify(view.loadProtection.scopes) : 'none'}`,
    `loadTypes ${view.loadTypes ? [...view.loadTypes.keys()].join(',') : 'none'}`,
    `strategyOpenings ${view.strategyOpenings?.length ?? 0}`,
    `openingLoad computed ${carriers.filter((field) => computed.has(field)).map(({ pointer }) => pointer).join(',') || '-'}`,
    `openingLoad not computed ${carriers.filter((field) => !computed.has(field)).map(({ pointer }) => pointer).join(',') || '-'}`,
  ].join(' | ');
}

describe('R6 an openingLoad on a field the projector did not recompute', () => {
  it('open a host, commit, write unrelated fields: loadProtection, loadTypes and the carriers of an openingLoad', async () => {
    const { solves, differences } = await observeSolves(scenes.R6);
    expect(differences).toEqual([]);
    const observed = { solves: solves.map(readOpening) };
    dumpObserved('R6', observed);
    expect(observed).toEqual(RULE_READING_FACTS.R6);
  });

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

describe('R7 the Solve that fails', () => {
  it('F and F2: which readings of each view are the preceding view objects', async () => {
    const { failure, transientFailure } = createFailureScenes();
    thrown.length = 0;
    const lines: string[] = [];
    for (const scene of [failure, transientFailure]) {
      const { solves, differences } = await observeSolves(scene);
      expect(differences).toEqual([]);
      for (const { label, call } of solves) {
        const { solution } = call;
        const isFailing = solution.exhausted.length > 0 || !!solution.lineageFailure || !!solution.arrayFailure;
        const previous = call.input.canonicalBindings?.previous?.fields;
        const readings = [...call.product!.view.fields.values()];
        const kept = readings.filter((reading) => previous?.get(reading.instance) === reading).map(readPointer);
        const fresh = readings.filter((reading) => previous?.get(reading.instance) !== reading).map(readPointer);
        lines.push(`${scene.name.slice(0, 2)} ${label}: failing ${isFailing}; previous ${previous ? 'present' : 'none'}; kept ${kept.join(',') || '-'}; new ${fresh.join(',') || '-'}`);
      }
    }
    const observed = { lines, thrown: [...thrown] };
    dumpObserved('R7', observed);
    expect(observed).toEqual(RULE_READING_FACTS.R7);
  });
});

describe('R8 a subtree reset with an inject host outside the scope', () => {
  it('the identity of view.injects entries against the preceding view', async () => {
    const injectsByFields = new WeakMap<object, readonly object[]>();
    let lastFields: object | undefined;
    const lines: string[] = [];
    const { differences } = await observeFullWalk(scenes.R8, {
      inspect: (call, label) => {
        const { view } = call.product!;
        const previous = call.input.canonicalBindings?.previous?.fields;
        const prior = previous ? injectsByFields.get(previous) : undefined;
        const z = [...view.fields.values()].find((reading) => readPointer(reading) === '/z');
        lines.push([
          label,
          `previous ${previous ? (previous === lastFields ? 'the preceding view fields' : 'another map') : 'none'}`,
          `preceding injects ${previous === lastFields ? 'known' : prior ? 'known by the map' : 'unknown'}`,
          `/z reading ${z && previous?.get(z.instance) === z ? 'kept' : 'new'}`,
          ...view.injects.map((entry, index) => {
            const before = prior ?? (lastFields ? injectsByFields.get(lastFields) : undefined);
            return `inject ${entry.context.dataPath} same object ${before?.[index] === entry}`;
          }),
        ].join(' | '));
        injectsByFields.set(view.fields, view.injects);
        lastFields = view.fields;
      },
    });
    expect(differences).toEqual([]);
    const observed = { lines };
    dumpObserved('R8', observed);
    expect(observed).toEqual(RULE_READING_FACTS.R8);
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

describe('R10 control: each cause is live where the journal names only the parent', () => {
  it("scene 2 list after insert(0): with only /list as candidate, which items each frame rule reaches", async () => {
    const scene = createCorpus().find(({ name }) => name === 'scene 2 list after insert(0)')!;
    const lines: string[] = [];
    const { differences } = await observeFullWalk(scene, {
      inspect: (call, label) => {
        const previous = call.input.canonicalBindings?.previous?.fields;
        if (!previous) return;
        const product = call.product!;
        const heldByPointer = new Map([...previous.values()].map((reading) => [readPointer(reading), reading]));
        const pointers = [...product.view.fields.values()].map(readPointer).filter((pointer) => pointer.startsWith('/list/'));
        for (const dropped of [undefined, 'lifetime', 'arrayLength', 'all'] as const) {
          const reached = readReached(product.view.fields, heldByPointer, { pointers: new Set(['/list']), slots: new Set() }, product, dropped);
          lines.push(`${label} ${dropped ?? 'whole rule'}: ${pointers.filter((pointer) => reached.has(pointer)).join(',') || '-'}`);
        }
      },
    });
    expect(differences).toEqual([]);
    const observed = { lines };
    dumpObserved('R10 control', observed);
    expect(observed).toEqual(RULE_READING_FACTS['R10 control']);
  });
});

describe('R11 a not live occurrence skipped under refused allocation with a transition', () => {
  it.each(['R11a', 'R11b'])('%s: transitions, refused allocations and the projected fields with a transition', async (key) => {
    const { solves, differences } = await observeSolves(scenes[key]);
    expect(differences).toEqual([]);
    const observed = {
      solves: solves.map(({ label, call, named }) => [
        label,
        `transition advances ${call.product!.lineageAdvances.filter(({ kind }) => kind === 'transition').map((advance) => advance.kind === 'transition' ? `/${advance.source.path.join('/')}` : '').join(',') || '-'}`,
        `refused frames ${call.frames.filter(({ canAllocate }) => !canAllocate).map(({ pointer, isLive }) => `${pointer} live ${isLive}`).join(',') || '-'}`,
        `with transition ${readProjected(call.solution.root).filter(({ transition }) => transition).map((field) =>
          `${field.pointer} live ${field.isLive} dormant ${field.isDormantLayout === true} source.instance ${field.source.instance ?? 'none'} named ${named.has(field.pointer)}`).join(',') || '-'}`,
      ].join(' | ')),
    };
    dumpObserved(key, observed);
    expect(observed).toEqual(RULE_READING_FACTS[key]);
  });
});

// Each verdict below reads the pinned facts; the tests above prove the pins equal the present run.
const facts = RULE_READING_FACTS as Record<string, Record<string, string[]>>;
const lineOf = (key: string, list: string, start: string) => facts[key][list].find((line) => line.startsWith(start));

describe('the readings of the slice 6 rule', () => {
  it('confirms the reading (R1): on 5c (2 held Solves, 9 changes) and on the depth scene (4 held Solves, 31 changes) nothing is outside the journal and the frame rule; every demanded place is named; a kept place demanded again is not reached, every demand is at a slot with no lifetime in the preceding view', () => {
    expect(facts['R1 5c'].classification).toEqual(['held 2 changed 9 alpha 0 beta 0 flags 0 other 0']);
    expect(facts['R1 R1'].classification).toEqual(['held 4 changed 31 alpha 0 beta 0 flags 0 other 0']);
    const demands = [...facts['R1 5c'].demands, ...facts['R1 R1'].demands].filter((line) => line.includes(' demand '));
    expect(demands.every((line) => line.includes('held false named true'))).toBe(true);
    expect(facts['R1 R1'].demands.filter((line) => line.includes('charged'))).toEqual([
      'load solve 1 charged owner /node/next',
      '3 /depth <- 3 solve 1 charged owner /node/next',
      '3 /depth <- 3 solve 1 charged owner /node/next/next',
    ]);
  });

  it('not reached (R2): a fields-group flag is hosted by its parent and reported there, but the host is named in every Solve, at depth 1 and 2, under a sibling write and a context change; the path table answers the host lifetime', () => {
    // The flag reads only the context, so a write calls and reports it in no Solve (decisions.md
    // "Flags are computed only when what they read changed"); every other Solve reports it at the host.
    for (const key of ['R2', 'R2b']) {
      const host = key === 'R2' ? '/box' : '/outer/box';
      const unreported: string[] = [];
      for (const line of facts[key].solves) {
        expect(line).toContain(`${host} named true`);
        if (line.includes('flag evaluations none')) unreported.push(line.split(' solve ')[0]);
        else expect(line).toContain(`at ${host} error false`);
      }
      expect(unreported).toEqual(key === 'R2' ? ['1 /a <- 1'] : ['1 /a <- 1', '2 /outer/b <- 1']);
    }
    expect(lineOf('R2', 'solves', '2 context')).toContain('instancesByPath /box 2');
    expect(lineOf('R2b', 'solves', '3 context')).toContain('instancesByPath /outer/box 4');
  });

  it('refutes the reading (R3): in the third Solve of the load the row of the not live /g carries source.instance 4 while instancesBySlot.get answers none; the second answers 4; /g is named in every Solve', () => {
    expect(facts.R3.solves.slice(0, 3)).toEqual([
      'load solve 1 | /g named true | occurrence live false source.instance none instancesBySlot.get 4 | frame canAllocate true binding at take none',
      'load solve 2 | /g named true | occurrence live false source.instance 4 instancesBySlot.get 4 | frame canAllocate true binding at take none',
      'load solve 3 | /g named true | occurrence live false source.instance 4 instancesBySlot.get none | frame canAllocate true binding at take none',
    ]);
  });

  it("not reached (R4): no Solve of K, N1 to N9, S1 to S10, M3, P13 or the prover scenes takes two frames at one typed slot; in scene 6 property '0' and item 0 have the slots /\"m\"/\"0\" and /\"m\"/0; every charge owner's frame precedes its demand", () => {
    expect(facts['R4 shared slots'].lines).toEqual([]);
    expect(lineOf('R4', 'solves', '2 /k <- 1')).toContain('occurrence live false slot /"m"/"0" source.instance none | occurrence live true slot /"m"/0 source.instance 4');
    const demands = [...facts['R1 5c'].demands, ...facts['R1 R1'].demands].filter((line) => line.includes(' demand '));
    expect(demands.every((line) => line.endsWith('owner frame first true'))).toBe(true);
  });

  it('refutes the reading (R5): the formula that never succeeded is named in every Solve, its register keeps an evaluation with the error, settings never carry derived, and its reading is kept at both unrelated writes', () => {
    for (const line of facts.R5.solves.slice(1)) {
      expect(line).toContain('/d named true | register evaluation true');
      expect(line).toContain('/d register isFormula false value undefined error true');
      expect(line).not.toContain('derived');
    }
    expect(facts.R5.solves.slice(2).every((line) => line.includes('/d reading kept'))).toBe(true);
  });

  it('confirms the reading (R6): an openingLoad is carried only by computed fields, in the opening Solves; loadProtection [["host","k"]] there and none after the commit', () => {
    for (const line of [...facts.R6.solves, ...facts['R6 K'].lines]) expect(line).toContain('openingLoad not computed -');
    expect(facts.R6.solves.filter((line) => !line.includes('loadProtection none')).map((line) => line.split(' | ')[0])).toEqual([
      '1 /on <- false solve 1',
      '1 /on <- false solve 2',
    ]);
  });

  it('confirms the reading (R7): the failing Solve of F keeps /u and that of F2 keeps /k, /u and /g as the preceding view objects', () => {
    expect(facts.R7.lines.filter((line) => line.includes('failing true; previous present'))).toEqual([
      'F  1 /on <- true solve 1: failing true; previous present; kept /u; new ,/on,/x,/y',
      'F2 1 /n <- 1 solve 1: failing true; previous present; kept /k,/u,/g; new ,/n,/x,/y',
    ]);
  });

  it('confirms the reading (R8): in the reset Solve previous is a map other than the preceding view fields, the /z reading is kept and its inject entry is the same object', () => {
    expect(lineOf('R8', 'lines', '2 /scope resetSubtree()')).toBe(
      '2 /scope resetSubtree() solve 1 | previous another map | preceding injects unknown | /z reading kept | inject /z same object true',
    );
  });

  it('not shown necessary (R10): dropping any one cause of the frame rule, or all five, adds no change outside on any scene of the premise pin; each cause is live where the journal names only the parent', () => {
    expect(facts.R10).toEqual({ lifetime: [], notLive: [], advanceValue: [], container: [], arrayLength: [], all: [] });
    expect(facts['R10 control'].lines.slice(0, 4)).toEqual([
      '1 insert(0, 0) solve 1 whole rule: /list/3',
      '1 insert(0, 0) solve 1 lifetime: /list/3',
      '1 insert(0, 0) solve 1 arrayLength: -',
      '1 insert(0, 0) solve 1 all: -',
    ]);
  });

  it('not reached (R11): no transition advance, no refused allocation and no projected field with a transition in R11a and R11b', () => {
    for (const key of ['R11a', 'R11b'])
      for (const line of facts[key].solves)
        expect(line).toContain('transition advances - | refused frames - | with transition -');
  });
});
