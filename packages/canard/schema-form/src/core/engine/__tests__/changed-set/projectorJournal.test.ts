// Design 3 section 4 scene 1: the projector's journal is complete. After every Solve with a
// predecessor, each live reading whose pointer no computing site recorded must equal the
// predecessor's reading; the one allowed exception is `output`/`localOutput` of an array
// item whose parent's extent moved (sentence 9). Corpus K is createCorpus().
import { describe, expect, it, vi } from 'vitest';

import { createCorpus } from './fixtures/corpus/createCorpus';
import type { CorpusScene } from './fixtures/corpus/types';
import {
  type JournalObservation,
  type JournalOptions,
  observeJournal,
} from './fixtures/journal/observeJournal';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));

/** Differences the trunk shows outside the record when a reopened container row is not computed. */
const ROW_BACKED_REFUTATIONS: Readonly<Record<string, readonly string[]>> = {
  'scale context-change': ['2 operation solve 1 /reader flags content'],
  'scene 3 subtree reset': [
    '3 /other <- 1 solve 1 /scope value identity',
    '3 /other <- 1 solve 1 /scope localOutput identity',
    '3 /other <- 1 solve 1 /scope output identity',
  ],
  'scene 5 flags and a reset predicate in authored order c, a, b': [
    '1 /u <- "unrelated" solve 1 /o value identity',
    '1 /u <- "unrelated" solve 1 /o localOutput identity',
    '1 /u <- "unrelated" solve 1 /o output identity',
    '2 context change solve 1 /o value identity',
    '2 context change solve 1 /o localOutput identity',
    '2 context change solve 1 /o output identity',
  ],
};

/** Differences the trunk shows outside the record when a reopened container row is computed. */
const COMPUTED_ROW_REFUTATIONS: Readonly<Record<string, readonly string[]>> = {
  'scale context-change': ['2 operation solve 1 /reader flags content'],
};

/** Handler-context keys that change outside the record, counted per key (row-backed split). */
const CONTEXT_CHANGES: Readonly<
  Record<string, Readonly<Record<string, number>>>
> = {
  'scale leaf-write': { parentValue: 65, rootValue: 65 },
  'scale loop-discovery': { parentValue: 64, rootValue: 64 },
  'scale load-defaults': { parentValue: 2016, rootValue: 2016 },
  'scale array-front-insert': { parentValue: 64, rootValue: 64 },
  'scale context-change': { context: 65 },
  'scale subtree-reset': { parentValue: 128, rootValue: 128 },
  'scale batch-write': { parentValue: 4032, rootValue: 4032 },
  'scale commit': { parentValue: 63, rootValue: 63 },
  'scale delivery': { parentValue: 80, rootValue: 80 },
  'facts s2a-alt derived reads ../t': { parentValue: 1, rootValue: 1 },
  'facts s2b y = ../x + 1': { parentValue: 1, rootValue: 1 },
  'facts s2c branch closes to terminal and reopens': {
    parentValue: 2,
    rootValue: 2,
  },
  'facts s3b insert at the head of a list': { parentValue: 1, rootValue: 1 },
  'facts s4a virtual group pair': { parentValue: 2, rootValue: 2 },
  'facts s4b fixed-prefix tuple loaded empty': { parentValue: 2, rootValue: 2 },
  'facts s4c undeclared keys removed and merged back': {
    parentValue: 2,
    rootValue: 2,
  },
  'facts s5b propertyOrder under a gate': { parentValue: 2, rootValue: 2 },
  'scene 2 middle property gated off and on': { parentValue: 4, rootValue: 4 },
  "scene 2 properties named '10' and '2'": { parentValue: 2, rootValue: 2 },
  'scene 2 list after insert(0)': { parentValue: 3, rootValue: 3 },
  'scene 2 two injects authored z before a': { parentValue: 12, rootValue: 12 },
  'scene 3 subtree reset': { parentValue: 3, rootValue: 5 },
  'scene 3 batch of two writes': { parentValue: 2, rootValue: 2 },
  'scene 4 eight nullable items with omitTrailingEmpty': {
    parentValue: 14,
    rootValue: 14,
  },
  'scene 4 virtual pair over a and b': { parentValue: 1, rootValue: 1 },
  'scene 5 flags and a reset predicate in authored order c, a, b': {
    context: 7,
    parentValue: 5,
    rootValue: 6,
  },
};

const corpus = createCorpus();
const observations = new Map<string, Promise<JournalObservation>>();

/** Run one scene once per split; later tests of the same file reuse the observation. */
const observe = (scene: CorpusScene, options: JournalOptions) => {
  const key = `${scene.name}|${options.isContainerRowComputed === true}`;
  let observation = observations.get(key);
  if (!observation) {
    observation = observeJournal(scene, options);
    observations.set(key, observation);
  }
  return observation;
};

/** Count changed context keys, sorted by key. */
const countContextKeys = ({ contextDifferences }: JournalObservation) => {
  const counts: Record<string, number> = {};
  for (const line of contextDifferences) {
    const key = line.slice(line.lastIndexOf(' context.') + ' context.'.length);
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return Object.fromEntries(
    Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)),
  );
};

for (const [split, isContainerRowComputed, refutations] of [
  [
    'a reopened container row is backed by its row (design 3 split)',
    false,
    ROW_BACKED_REFUTATIONS,
  ],
  [
    'a reopened container row is computed (it reassembles its value)',
    true,
    COMPUTED_ROW_REFUTATIONS,
  ],
] as const)
  describe(split, () => {
    const options = { isContainerRowComputed };
    for (const scene of corpus) {
      const refuted = refutations[scene.name];
      if (refuted)
        it(`refutes design 3: a reading changes outside the projector record in ${scene.name}`, async () => {
          const observed = await observe(scene, options);
          expect(observed.differences).toEqual(refuted);
          expect(observed.extentDifferences).toEqual([]);
        });
      else
        it(`every reading outside the projector record is unchanged in ${scene.name}`, async () => {
          const observed = await observe(scene, options);
          expect(observed.differences).toEqual([]);
          expect(observed.extentDifferences).toEqual([]);
        });
    }
  });

describe('handler context outside the projector record (kept apart from the proposition)', () => {
  for (const scene of corpus)
    it(`records which context keys change in ${scene.name}`, async () => {
      const observed = await observe(scene, { isContainerRowComputed: false });
      expect(countContextKeys(observed)).toEqual(
        CONTEXT_CHANGES[scene.name] ?? {},
      );
    });
});

it('names every refuted scene that the corpus contains', () => {
  const names = corpus.map(({ name }) => name);
  for (const name of [
    ...Object.keys(ROW_BACKED_REFUTATIONS),
    ...Object.keys(COMPUTED_ROW_REFUTATIONS),
    ...Object.keys(CONTEXT_CHANGES),
  ])
    expect(names).toContain(name);
  expect(new Set(names).size).toBe(names.length);
});
