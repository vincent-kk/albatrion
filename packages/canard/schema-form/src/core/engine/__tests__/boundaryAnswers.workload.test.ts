import { resolve } from 'node:path';
import { expect, it } from 'vitest';

import { judgeModelAnswer } from './fixtures/judgeModelAnswer';
import { readModelAnswers } from './fixtures/modelAnswers';

const TABLE = resolve(
  __dirname,
  '../../../../tools/model-scenes/boundary-answers.jsonl',
);

/** Forms the engine refuses, by origin and by the name of the refusal. An origin without a row has none. */
const REFUSED: Record<string, Readonly<Record<string, number>>> = {
  'conflict-readers': {
    'position-gated-chain': 1,
  },
  'feedback-design': {
    'position-container': 88,
    'position-feeds-items': 24,
    'position-gated-chain': 15,
    'position-reader-inside': 177,
  },
  'feedback-review': {
    'controls.inject': 156,
    'position-container': 127,
    'position-feeds-items': 112,
    'position-gated-chain': 9,
    'position-reader-inside': 270,
  },
  'first-layout-audit': {
    'options.terminal': 40,
  },
  'gate-audit': {
    union: 1,
  },
  'gate-design': {
    'position-container': 1,
  },
  'gate-review': {
    addressedControl: 18,
    ref: 17,
    union: 6,
  },
  'leaving-redesign': {
    'position-container': 16,
    'position-gated-chain': 16,
    'position-reader-inside': 3,
  },
  'leaving-second': {
    'position-gated-chain': 4,
  },
  'moved-row': {
    'position-feeds-items': 3,
    'position-gated-chain': 4,
  },
  'position-design': {
    'position-container': 25,
    'position-gated-chain': 8,
  },
  'position-ownership': {
    array: 30,
    'options.terminal': 4,
    'position-container': 3,
    'position-gated-chain': 6,
    'position-reader-inside': 6,
    union: 60,
  },
  'position-rebase': {
    'position-container': 2,
    'position-gated-chain': 1,
  },
  'position-review': {
    array: 3,
    'position-container': 337,
    'position-gated-chain': 32,
  },
  'redesign-audit': {
    'position-reader-inside': 40,
  },
  'row-law': {
    'controls.inject': 167,
  },
  'snapshot-review': {
    array: 17,
  },
  'tuple-kinds': {
    array: 21,
    arrayProperties: 31,
    'position-feeds-items': 2,
  },
  'type-changes': {
    array: 2,
    arrayProperties: 4,
  },
  'wake-review': {
    array: 11,
    'position-container': 6,
    'position-gated-chain': 17,
  },
};

/** Forms whose answer the engine does not give yet, by cause: a name of KNOWN-DEFECTS.md (step 03) or a description. */
const DEFERRED: Record<string, readonly string[]> = {
  // The cause below has no row in KNOWN-DEFECTS.md.
  'a condition reads a trailing row that the list trims': [
    'position-design/no-items-trimmed',
  ],
  'formula-in-rows-of-a-list-that-loses-its-value': [
    'row-law/row-template/converted/1',
    'row-law/formula-signal/converted/5',
    'row-law/fragment-extra/raw/5',
    'row-law/context/missing/3',
    'row-law/default-signal/key/3',
    'row-law/row-template/outside/3',
    'row-law/minimal/fallback/2',
    'row-law/empty-before/raw/0',
    'row-law/switch-default/missing/0',
    'row-law/empty-before/spare/1',
    'row-law/switch-default/outside/1',
    'row-law/random/missing/33',
    'row-law/random/outside/108',
    'row-law/random/raw/277',
    'wake-review/review 26',
    'wake-review/review 953',
    'wake-review/review 1011',
  ],
};
const DEFERRED_NAMES = Object.values(DEFERRED).flat();

/** The origin of a form, the review or design it was written for, is the first part of its name. */
const readOrigin = (name: unknown) => String(name).split('/')[0];

const ANSWERS = [...readModelAnswers(TABLE)];
const ORIGINS = [...new Set(ANSWERS.map(({ name }) => readOrigin(name)))];

it('names only origins and forms the table holds', () => {
  const names = new Set(ANSWERS.map(({ name }) => String(name)));
  expect(names.size).toBe(ANSWERS.length);
  expect(DEFERRED_NAMES.filter((name) => !names.has(name))).toEqual([]);
  expect(
    Object.keys(REFUSED).filter((origin) => !ORIGINS.includes(origin)),
  ).toEqual([]);
});

it.each(ORIGINS)('settles the forms of %s as the model answers', (origin) => {
  const refused: Record<string, number> = {};
  const different = new Map<string, string>();
  for (const answer of ANSWERS) {
    if (readOrigin(answer.name) !== origin) continue;
    const verdict = judgeModelAnswer(answer);
    if (verdict.kind === 'refused')
      refused[verdict.refusal] = (refused[verdict.refusal] ?? 0) + 1;
    else if (verdict.kind === 'different')
      different.set(
        String(answer.name),
        `input ${verdict.index} ${verdict.error ?? verdict.path}`,
      );
  }
  expect({
    noLongerDifferent: DEFERRED_NAMES.filter(
      (name) => readOrigin(name) === origin && !different.has(name),
    ),
    newlyDifferent: [...different]
      .filter(([name]) => !DEFERRED_NAMES.includes(name))
      .map(([name, place]) => `${name}: ${place}`),
    refused,
  }).toEqual({
    noLongerDifferent: [],
    newlyDifferent: [],
    refused: REFUSED[origin] ?? {},
  });
});
