// Properties P1 to P5 of design-flags-as-readers section 5 (b), under decisions.md "Flags are
// computed only when what they read changed", over corpus K, the flag scenes (X1 to X7, F6 and the
// proof review's scenes) and a generated corpus of flag forms covering every read kind of section
// 2. P1 and P2 compare with judge W's frozen walk, which evaluates every flag at every live field
// on the same solution; a Solve that ends in a budget error is compared with the reference
// interpreter (a blocked flag contributes nothing, D137). P3's expected calls come from the
// reference interpreter, or are derived from the form (a write that no declaration reads). The
// reference compares a flag's readings by content and tells the signs of zero apart; the engine
// compares a decision's consumed facts by identity (decisions.md, flags), so it may call a flag more
// often, never less, and only where a flag reads an object: P3 is exact for every other form and
// pins the excess of the object kind.
import { describe, expect, it, vi } from 'vitest';

import { createCorpus } from './fixtures/corpus/createCorpus';
import type { CorpusScene } from './fixtures/corpus/types';
import { createFlagReadingScenes } from './fixtures/flags/createFlagReadingScenes';
import { createFlagReviewScenes } from './fixtures/flags/createFlagReviewScenes';
import { flagCallLog } from './fixtures/flags/flagCallLog';
import { countFlagCalls } from './fixtures/flags/properties/countFlagCalls';
import { FLAG_PROBES } from './fixtures/flags/properties/createPropertyContext';
import { FLAG_FORM_PARTS } from './fixtures/flags/properties/flagFormParts';
import { generateFlagForms } from './fixtures/flags/properties/generateFlagForms';
import {
  type BlockedExpectation,
  observeFlagProperties,
  type PropertyRecord,
} from './fixtures/flags/properties/observeFlagProperties';
import { playReference } from './fixtures/flags/properties/playReference';
import { toCorpusScene } from './fixtures/flags/properties/toCorpusScene';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

/** Number of generated forms and the seed of the generator. */
const GENERATED = { count: 52, seed: 20261209 };

/** Every flag field of a blocked Solve reads as no flag: the reference's X4 and P4 (`flagEquations.test.ts`). */
const NOTHING: BlockedExpectation = { flags: new Map(), failures: [] };

/** The reference's blocked Solves of the flag scenes, by scene and operation ordinal (0 = the load). */
const FLAG_SCENES_BLOCKED: Readonly<Record<string, Readonly<Record<number, BlockedExpectation>>>> = {
  'X4 blocked': { 1: NOTHING, 2: NOTHING },
  'P4 a loop exhausted at load': { 0: NOTHING },
};

/**
 * Calls per operation of the flag scenes' flag expressions that call a probe, from the reference
 * interpreter (slice (a)'s calls per scene, pinned by `step-reference/flagEquations.test.ts`); X7's
 * form here has one root target, which calls the same three flags at load. P4's blocked `big` is
 * its one probe flag. Scenes the reference does not model, and flags without a probe, are absent.
 */
const FLAG_SCENE_CALLS: Readonly<Record<string, readonly number[]>> = {
  'X1 gated sibling': [1, 1, 1, 1],
  'X1 not live sibling': [1, 1, 1, 1],
  'X1 virtual group': [1, 0, 0, 0],
  'X1 trimmed array tail': [1, 1, 0, 1],
  'X1 item by index after a front insert': [1, 1, 1],
  'X1 host itself under a derived': [1, 1, 1, 1],
  'X1 object whose child a later gate removes': [1, 1, 1],
  'X1 context': [1, 1, 1, 0, 1],
  'X2 flag inside a gated allOf of its own field': [0, 0, 0, 0],
  'X2 flag inside a gated allOf of the parent': [0, 1, 1, 0],
  'X2 parent replaced by a scalar': [1, 0, 1],
  'X2 array item added': [1, 1, 1],
  // D140: the reference's register is the last completed Solve's, so the recovery reuses the load's result.
  'X4 blocked': [1, 0, 0, 0],
  'X5 several layouts': [1, 1, 1],
  'X6 retry across Solves': [1, 2, 1, 1],
  'X7 order': [3],
  'P4 a loop exhausted at load': [0],
};

/** Probe functions of the flag scenes that flag expressions call; `t` is a twin gate. */
const FLAG_SCENE_PROBES = ['f', 'lt', 'boom', 'off', 'chk', 'big', 'k'];

const flagScenes: readonly CorpusScene[] = [
  ...Object.values(createFlagReadingScenes()),
  ...Object.values(createFlagReviewScenes()),
];
/**
 * Calls above the reference's, as `<form> operation <ordinal>: <excess>` (0 = the load), in the
 * generated forms of the object read kind: a reading rebuilt with equal content agrees in the
 * reference and not by identity, so the engine evaluates the flag again.
 */
const OBJECT_READ_EXCESS = [
  'G3 object+gatedSibling+sibling operation 1: 1',
  'G29 object+sibling+fieldsOwner operation 1: 1',
  'G29 object+sibling+fieldsOwner operation 5: 1',
  'G39 sibling+object operation 1: 1',
  'G42 object+absolute+absolute operation 1: 1',
];

/** Whether a generated form draws the read kind whose flag reads a whole object. */
const readsObject = (formName: string) => formName.split(' ')[1].split('+').includes('object');

const forms = generateFlagForms(GENERATED.count, GENERATED.seed);
const references = new Map(forms.map((form) => [form.name, playReference(form)]));

/** One recorded run per scene: the group it belongs to and its properties. */
const runs = new Map<string, Promise<PropertyRecord>>();

/** Run every scene of the three corpora once; later tests reuse the records. */
const observeAll = async () => {
  const records: [group: string, name: string, record: PropertyRecord][] = [];
  for (const scene of createCorpus())
    records.push(['K', scene.name, await observeOnce(scene)]);
  for (const scene of flagScenes)
    records.push([
      'flag scenes',
      scene.name,
      await observeOnce(scene, {
        blocked: (ordinal) => FLAG_SCENES_BLOCKED[scene.name]?.[ordinal],
      }),
    ]);
  for (const form of forms) {
    const log: string[] = [];
    const steps = references.get(form.name)!;
    records.push([
      'generated',
      form.name,
      await observeOnce(toCorpusScene(form, log), {
        blocked: (ordinal) => (steps[ordinal].isBudget ? { flags: steps[ordinal].flags, failures: steps[ordinal].flagFailures } : undefined),
        twins: { sites: form.flags, log },
      }),
    ]);
  }
  return records;
};

/** Observe one scene once. */
const observeOnce = (
  scene: CorpusScene,
  options?: Parameters<typeof observeFlagProperties>[1],
) => {
  let run = runs.get(scene.name);
  if (!run) runs.set(scene.name, (run = observeFlagProperties(scene, options)));
  return run;
};

let all: ReturnType<typeof observeAll> | undefined;

/** Violations of one property over the three corpora, as `<group> <scene>: <line>`. */
const violations = async (property: 'p1' | 'p2' | 'p4' | 'p5') =>
  (await (all ??= observeAll())).flatMap(([group, name, record]) =>
    record[property].map((line) => `${group} ${name}: ${line}`),
  );

describe('flag properties against the full evaluation (design-flags-as-readers 5 (b))', () => {
  it('generates a corpus in which every read kind leads a form and every form plays in the reference', () => {
    expect(forms).toHaveLength(GENERATED.count);
    expect(new Set(forms.map(({ name }) => name.split(' ')[1].split('+')[0]))).toEqual(
      new Set(Object.keys(FLAG_FORM_PARTS)),
    );
    expect([...references.values()].some((steps) => steps.some(({ isBudget }) => isBudget))).toBe(true);
    expect([...references.values()].some((steps) => steps.some(({ flagFailures }) => flagFailures.length > 0))).toBe(true);
  });

  it('P1: in every successful Solve each live field has the flags of the full evaluation, and in a Solve that ends in a budget error the reference\'s', async () => {
    expect(await violations('p1')).toEqual([]);
  });

  it('P2: the failing flag occurrences of every Solve are those of the full evaluation, and the reference\'s in a Solve that ends in a budget error', async () => {
    expect(await violations('p2')).toEqual([]);
  });

  it('P3: a flag is called at least as often as the reference interpreter calls it in each operation of the generated forms, exactly as often where no flag reads an object, and the object kind\'s excess is pinned', async () => {
    const differences: string[] = [];
    const excess: string[] = [];
    for (const form of forms) {
      const log: string[] = [];
      const calls = await countFlagCalls(toCorpusScene(form, log), () =>
        log.filter((call) => FLAG_PROBES.includes(call.split(' ')[0])).length,
      );
      const expected = references.get(form.name)!.map(({ calls }) => calls);
      if (calls.length !== expected.length)
        differences.push(`${form.name}: ${JSON.stringify(calls)} expected ${JSON.stringify(expected)}`);
      expected.forEach((reference, ordinal) => {
        const count = calls[ordinal];
        if (count > reference && readsObject(form.name))
          excess.push(`${form.name} operation ${ordinal}: ${count - reference}`);
        else if (count !== reference)
          differences.push(`${form.name} operation ${ordinal}: ${count} expected ${reference}`);
      });
    }
    expect(differences).toEqual([]);
    expect(excess).toEqual(OBJECT_READ_EXCESS);
  });

  it('P3: a flag is called as often as the reference interpreter calls it, in each operation of the flag scenes', async () => {
    const differences: string[] = [];
    for (const scene of flagScenes) {
      const expected = FLAG_SCENE_CALLS[scene.name];
      if (!expected) continue;
      const calls = await countFlagCalls(scene, () =>
        flagCallLog.filter(({ name }) => FLAG_SCENE_PROBES.includes(name)).length,
      );
      if (JSON.stringify(calls) !== JSON.stringify(expected))
        differences.push(`${scene.name}: ${JSON.stringify(calls)} expected ${JSON.stringify(expected)}`);
    }
    expect(differences).toEqual([]);
  });

  // D140: a write that nothing reads calls only the flags the reference calls there: a flag that
  // threw before (it is evaluated again), and a flag whose held result a failed Solve could not renew.
  it('P3: a write that no declaration reads calls only the flags the reference calls again, and the object kind\'s pinned excess (nothing reads /u)', async () => {
    const called: string[] = [];
    const excess: string[] = [];
    const retried: string[] = [];
    for (const form of forms) {
      const log: string[] = [];
      const calls = await countFlagCalls(toCorpusScene(form, log), () =>
        log.filter((call) => FLAG_PROBES.includes(call.split(' ')[0])).length,
      );
      const expected = references.get(form.name)!;
      for (const ordinal of form.unrelated) {
        const count = calls[ordinal + 1];
        const reference = expected[ordinal + 1].calls;
        if (count > reference && readsObject(form.name))
          excess.push(`${form.name} operation ${ordinal + 1}: ${count - reference}`);
        else if (count !== reference)
          called.push(`${form.name} operation ${ordinal + 1}: ${count} expected ${reference}`);
        if (count !== 0) retried.push(`${form.name} operation ${ordinal + 1}: ${count}`);
      }
    }
    expect(called).toEqual([]);
    expect(excess).toEqual([OBJECT_READ_EXCESS[2], OBJECT_READ_EXCESS[3]]);
    // The object kind's two lines are its pinned excess; the other four are the reference's own calls.
    expect(retried).toEqual([
      'G12 throwing+throwing operation 4: 1',
      'G19 context+loop+context operation 6: 2',
      'G29 object+sibling+fieldsOwner operation 5: 1',
      'G39 sibling+object operation 1: 1',
      'G40 absolute+throwing operation 5: 1',
      'G47 fieldsOwner+throwing+gatedSibling operation 4: 1',
    ]);
  });

  it('P4: every reading whose flags changed is named by the journal of its Solve', async () => {
    expect(await violations('p4')).toEqual([]);
  });

  it('P5: in every Solve in which a generated flag\'s result changed, its twin gate reading the same addresses was called', async () => {
    expect(await violations('p5')).toEqual([]);
  });

  it('checks something in each corpus: Solves, blocked Solves, changed flags and twin checks', async () => {
    const totals: Record<string, PropertyRecord['counts']> = {};
    for (const [group, , { counts }] of await (all ??= observeAll())) {
      const total = (totals[group] ??= { solves: 0, blocked: 0, changed: 0, twins: 0 });
      for (const key of Object.keys(counts) as (keyof typeof counts)[]) total[key] += counts[key];
    }
    for (const group of ['K', 'flag scenes', 'generated']) expect(totals[group].changed).toBeGreaterThan(0);
    expect(totals['flag scenes'].blocked).toBeGreaterThan(0);
    expect(totals.generated.blocked).toBeGreaterThan(0);
    expect(totals.generated.twins).toBeGreaterThan(0);
  });
});
