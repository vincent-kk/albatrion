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
  'feedback-review': {
    'controls.inject': 72,
  },
  'first-layout-audit': {
    'options.terminal': 40,
  },
  'gate-audit': {
    union: 1,
  },
  'gate-review': {
    addressedControl: 18,
    ref: 17,
    union: 6,
  },
  'position-ownership': {
    array: 30,
    'options.terminal': 4,
    union: 60,
  },
  'position-review': {
    array: 3,
  },
  recursive: {
    ref: 3,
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
  },
  'type-changes': {
    array: 2,
    arrayProperties: 4,
  },
  'wake-review': {
    array: 11,
  },
};

/** Forms whose answer the engine does not give yet, by cause: a name of KNOWN-DEFECTS.md (step 02 or 03). */
const DEFERRED: Record<string, readonly string[]> = {
  'row-inserted-before': ['recursive/row-inserted-before'],
  'same-reference': ['same-reference/position', 'same-reference/sibling'],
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
