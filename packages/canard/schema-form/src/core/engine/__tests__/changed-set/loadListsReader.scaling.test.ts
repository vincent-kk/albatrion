// Slice 6 S5's premises, run on the present code before S5 is built: who reads view.loadTypes and
// view.loadStrategies and how (fact 1), whether each entry equals a reader over results (fact 2,
// R13), what an unrelated write after an opening carries (fact 3, R6), which candidate a pointer
// with two keeps (fact 4), and how many entries the merge writes per operation (fact 5).
import { describe, expect, it, vi } from 'vitest';

import { createFailureScenes } from './fixtures/claims/createFailureScenes';
import { createNotLiveScenes } from './fixtures/claims/createNotLiveScenes';
import { createPresenceScenes } from './fixtures/claims/createPresenceScenes';
import { createProverScenes } from './fixtures/claims/createProverScenes';
import { createRuleReadingScenes } from './fixtures/claims/createRuleReadingScenes';
import { createContextScenes } from './fixtures/context/createContextScenes';
import { createCorpus } from './fixtures/corpus/createCorpus';
import { mountForm } from './fixtures/corpus/mountForm';
import { runScene } from './fixtures/corpus/runScene';
import { createScaleScenes } from './fixtures/corpus/scaleScenes';
import type { CorpusScene } from './fixtures/corpus/types';
import { writeAt } from './fixtures/corpus/writeAt';
import { createDeliveryScenes } from './fixtures/delivery/createDeliveryScenes';
import { createFlagReadingScenes } from './fixtures/flags/createFlagReadingScenes';
import { createFlagReviewScenes } from './fixtures/flags/createFlagReviewScenes';
import { createFindingScenes } from './fixtures/fullWalk/createFindingScenes';
import { createOtherFamilyScenes } from './fixtures/fullWalk/createOtherFamilyScenes';
import { createViewScenes } from './fixtures/fullWalk/createViewScenes';
import { disarmFullWalkProbe, fullWalkProbe } from './fixtures/fullWalk/fullWalkProbe';
import { observeFullWalk } from './fixtures/fullWalk/observeFullWalk';
import {
  createTally,
  judgeLoadLists,
  type LoadListTally,
  readOpeningFacts,
} from './fixtures/loadLists/judgeLoadLists';
import {
  CANDIDATE_HOLDERS,
  ENTRIES_WRITTEN,
  FAMILY_FACTS,
  OPENING_FACTS,
  PRODUCT_READS,
} from './fixtures/loadLists/loadListPins';
import { loadListProbe } from './fixtures/loadLists/loadListProbe';
import { createOrderScenes } from './fixtures/order/createOrderScenes';
import { createPathReadScenes } from './fixtures/pathRead/createPathReadScenes';
import { createKeptReadingScenes } from './fixtures/terminal/createKeptReadingScenes';
import { createTerminalScenes } from './fixtures/terminal/createTerminalScenes';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));
await vi.hoisted(() => import('./fixtures/loadLists/installLoadListProbe'));

/** W's differences in these runs: flag members of blocked Solves, the same without the load-list probe. */
const WALK_DIFFERENCES: Readonly<Record<string, readonly string[]>> = {
  flagReading: ['X4 blocked 1 /on <- true solve 1 fields 5 flags', 'X4 blocked 2 /u <- "a" solve 1 fields 5 flags'],
  flagReview: [
    'P4 a loop exhausted at load load solve 1 fields 4 flags',
    'P4 a loop exhausted at load load solve 1 fields 5 flags',
  ],
};

/** A host with a terminal strategy between two plain fields, opened by its gate turning off. */
const openingForm = () =>
  mountForm(
    {
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        before: { type: 'string' },
        host: {
          type: 'object',
          properties: { k: { type: 'string' } },
          allOf: [{ controls: { active: '../on' }, options: { terminal: true } }],
        },
        after: { type: 'string' },
      },
    },
    { on: true, before: 'b', host: { k: 'a' }, after: 'c' },
  );

/** Fact 3's scenes: an opening, then an unrelated write, and openingScope's form. */
const OPENING_SCENES: CorpusScene[] = [
  {
    name: 'R6 open /host, then write /before',
    mount: openingForm,
    steps: [writeAt('/on', false), writeAt('/before', 'x')],
  },
  {
    name: 'R6 open /host, then write /after',
    mount: openingForm,
    steps: [writeAt('/on', false), writeAt('/after', 'y')],
  },
  {
    name: 'openingScope opening in the middle',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            a: { type: 'string' },
            on: { type: 'boolean' },
            c: {
              type: 'object',
              properties: {
                k: { type: 'string' },
                d: { type: 'string', controls: { derived: '../k + "!"' } },
              },
              allOf: [{ controls: { active: '../on' }, options: { terminal: true } }],
            },
            z: { type: 'string', controls: { derived: '../a + "?"' } },
          },
        },
        { a: 'a', on: true, c: { k: 'x' } },
      ),
    steps: [writeAt('/on', false), writeAt('/a', 'b')],
  },
];

const SCALE_ROWS_256 = ['scale load', 'scale load-defaults', 'scale subtree-reset'];

/** Every family the judge runs, each a list of corpus scenes. */
const FAMILIES: Readonly<Record<string, () => CorpusScene[]>> = {
  K: () => createCorpus(),
  views: () => createViewScenes(),
  otherFamily: () => createOtherFamilyScenes([]),
  findings: () => Object.values(createFindingScenes()),
  prover: () => Object.values(createProverScenes()).map(({ scene }) => scene),
  failure: () => Object.values(createFailureScenes()),
  notLive: () => Object.values(createNotLiveScenes()),
  presence: () => Object.values(createPresenceScenes()),
  ruleReading: () => Object.values(createRuleReadingScenes()),
  order: () => createOrderScenes(),
  terminal: () => createTerminalScenes(),
  keptReading: () => createKeptReadingScenes(),
  pathRead: () => createPathReadScenes(),
  delivery: () => createDeliveryScenes(),
  context: () => createContextScenes([]),
  flagReading: () => Object.values(createFlagReadingScenes()),
  flagReview: () => Object.values(createFlagReviewScenes()),
  opening: () => OPENING_SCENES,
  'scale 256': () => createScaleScenes(256).filter(({ name }) => SCALE_ROWS_256.includes(name)),
};

/** Product and test reads of the published lists, by `<list> | <operation> | <caller> | <via>`. */
const reads = new Map<string, number>();
loadListProbe.onRead = ({ list, operation, caller, via }) => {
  const key = `${list} | ${operation} | ${caller} | ${via}`;
  reads.set(key, (reads.get(key) ?? 0) + 1);
};

const holders: Record<string, number> = {};
const opening: string[] = [];

describe('facts 2, 3 and 4: the load lists against a reader over results, on every family', () => {
  it.each(Object.keys(FAMILIES))('%s', async (family) => {
    const tally: LoadListTally = createTally();
    const walkDifferences: string[] = [];
    let views = 0;
    for (const scene of FAMILIES[family]()) {
      const { differences, views: count } = await observeFullWalk(scene, {
        inspect: (call, label) => {
          judgeLoadLists(call, `${scene.name} ${label}`, tally);
          if (family === 'opening' && !label.startsWith('load '))
            for (const line of readOpeningFacts(call)) opening.push(`${scene.name} ${label} ${line}`);
        },
      });
      views += count;
      walkDifferences.push(...differences.map((line) => `${scene.name} ${line}`));
    }
    for (const [key, count] of Object.entries(tally.holders)) holders[key] = (holders[key] ?? 0) + count;
    expect(walkDifferences).toEqual(WALK_DIFFERENCES[family] ?? []);
    expect(tally.differences).toEqual([]);
    expect(
      `${tally.solvesWithLists} Solves with lists of ${views}; loadTypes ${tally.typePointers} pointers ` +
      `(${tally.sameObject} the same array object, ${tally.equalOtherObject} another), loadStrategies ` +
      `${tally.strategyPointers}; ${tally.beforeStart} before the start; not live rows ${JSON.stringify(tally.addresses)}`,
    ).toBe(FAMILY_FACTS[family]);
  });

  it('fact 3: after an opening, the unrelated write carries no opening load and no lists in either walk', () => {
    expect(opening).toEqual(OPENING_FACTS);
  });

  it('fact 4: a pointer with two candidates holds its live one, else its first not live one', () => {
    expect(holders).toEqual(CANDIDATE_HOLDERS);
  });

  it('fact 1: the product reads the lists by key only, through createProtectionTypeReader', () => {
    const product: Record<string, number> = {};
    for (const [key, count] of reads) {
      if (key.includes('__tests__')) continue;
      const file = key.replace(/:\d+/g, '');
      product[file] = (product[file] ?? 0) + count;
    }
    expect(product).toEqual(PRODUCT_READS);
  });
});

describe('fact 5: entries the merge writes per operation on the scale rows', () => {
  const rows = [64, 256, 1024].flatMap((size) =>
    createScaleScenes(size).map((scene) => [size, scene.name, scene] as const));
  it.each(rows)('size %i %s', async (size, name, scene) => {
    let step = '';
    const perStep = new Map<string, { solves: number; types: number; strategies: number }>();
    fullWalkProbe.runsFrozenWalk = false;
    // Reads were recorded by the families above; a stack per read would dominate these runs.
    loadListProbe.onRead = undefined;
    loadListProbe.onWrites = ({ loadTypes, loadStrategies }) => {
      const record = perStep.get(step) ?? { solves: 0, types: 0, strategies: 0 };
      record.solves++;
      record.types += loadTypes;
      record.strategies += loadStrategies;
      perStep.set(step, record);
    };
    try {
      await runScene(scene, (next) => {
        step = next;
      });
    } finally {
      loadListProbe.onWrites = undefined;
      disarmFullWalkProbe();
    }
    const expected = Object.entries(ENTRIES_WRITTEN[size]).filter(([key]) => key.startsWith(`${name} `));
    expect([...perStep].map(([label, { solves, types, strategies }]) => [
      `${name} ${label}`,
      `${solves} Solves with lists, loadTypes ${types}, loadStrategies ${strategies}`,
    ])).toEqual(expected);
  });
});
