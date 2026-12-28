import { resolve } from 'node:path';
import { expect, it } from 'vitest';

import { findGroupDifference } from './fixtures/findGroupDifference';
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
  'fold-review': {
    'controls.inject': 5,
  },
  'gate-audit': {
    union: 1,
  },
  'gated-shapes': {
    'controls.inject': 400,
    ref: 160,
  },
  'gate-review': {
    addressedControl: 18,
    union: 6,
  },
  'give-list': {
    'controls.inject': 100,
  },
  'if-reading': {
    'controls.inject': 188,
    ref: 64,
  },
  'lifted-refusals': {
    'controls.inject': 30,
    ref: 5,
  },
  'overlay-02': {
    array: 2,
    arrayProperties: 1,
    derivedContainer: 2,
    derivedItemRoot: 4,
    'options.terminal': 2,
    ref: 1,
    virtualGroup: 2,
  },
  'position-laws': {
    array: 6,
    'controls.inject': 1,
    'options.terminal': 16,
  },
  'position-ownership': {
    array: 30,
    'options.terminal': 4,
    union: 60,
  },
  'position-review': {
    array: 3,
  },
  'recursive-positions': {
    array: 4,
  },
  'recursive-reads': {
    array: 2,
    dependency: 44,
  },
  'region-keys': {
    ref: 1,
  },
  'review-shared-ref': {
    array: 67,
    dependency: 2,
    derivedContainer: 13,
    derivedItemRoot: 91,
  },
  'review-judge': {
    'controls.inject': 24,
    ref: 6,
  },
  'row-law': {
    'controls.inject': 167,
  },
  'shared-02': {
    array: 26,
    'controls.inject': 12,
    derivedContainer: 73,
    derivedItemRoot: 288,
    ref: 8,
    virtualGroup: 26,
  },
  'snapshot-review': {
    array: 17,
  },
  'structure-review': {
    array: 3,
    'options.terminal': 1,
    ref: 1,
    union: 1,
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

/**
 * Forms whose answer the engine does not give yet, with the first place where it differs, by cause: a name of
 * KNOWN-DEFECTS.md (step 02 or 03).
 */
const DEFERRED: Record<string, Readonly<Record<string, string>>> = {
  'reference-settings/kinds 1117': {
    'reference-settings/kinds 1117': 'input 5 /f/x',
  },
  'recursive-tuple-and-rest': {
    'recursive-reads/tuple and rest are one definition, two rows at once':
      'input 1 No parent record or child entry for an arriving lifetime at /n/0/n/1',
    'recursive-reads/tuple and rest are one definition, then another input':
      'input 1 No parent record or child entry for an arriving lifetime at /n/0/n/1',
  },
  'mixed-position-formula': {
    'structure-review/mixed-position-formula': 'input 0 /see',
  },
  'shared-virtual-group': Object.fromEntries([
    ...[
      'policy/plain/group/none/0/load',
      'policy/plain/group/none/1/load',
      'policy/plain/group/true/0/load',
      'policy/plain/group/true/1/load',
      'policy/recursive/group/none/0/load',
      'policy/recursive/group/none/1/load',
      'policy/recursive/group/true/0/load',
      'policy/recursive/group/true/1/load',
      'reason/scalar/group/0/load',
      'reason/scalar/group/1/load',
      'reason/blank/group/0/load',
      'reason/blank/group/1/load',
      'inject/none/group/0/load',
      'inject/number/group/0/load',
      'prefix/old/group/0/load',
      'prefix/old/group/1/load',
      'policy/target/group/none/0/load',
      'policy/target/group/none/1/load',
      'policy/target/group/true/0/load',
      'policy/target/group/true/1/load',
      'policy/holder/group/none/0/load',
      'policy/holder/group/none/1/load',
      'policy/holder/group/true/0/load',
      'policy/holder/group/true/1/load',
      'policy/sibling/group/none/0/load',
      'policy/sibling/group/none/1/load',
      'policy/sibling/group/true/0/load',
      'policy/sibling/group/true/1/load',
      'reason/key/group/0/load',
      'reason/key/group/1/load',
      'reason/flag/group/0/load',
      'reason/flag/group/1/load',
      'reason/array/group/0/load',
      'reason/array/group/1/load',
      'reason/sibling/group/0/load',
      'reason/sibling/group/1/load',
      'reason/default/group/0/load',
      'reason/default/group/1/load',
      'inject/target/group/0/load',
      'prefix/default/group/0/load',
      'prefix/default/group/1/load',
      'prefix/key/group/0/load',
      'prefix/key/group/1/load',
      'prefix/flag/group/0/load',
      'prefix/flag/group/1/load',
    ].map((name) => ['shared-02/' + name, 'input 0 /g']),
    ...[
      'inside/p/group/none/0/load',
      'inside/r/group/none/0/load',
      'inside/t/group/none/0/load',
      'inside/f/group/none/0/load',
      'inside/f/group/holder/0/load',
      'inside/p/group/target/0/load',
      'inside/p/group/holder/0/load',
      'inside/r/group/target/0/load',
      'inside/r/group/holder/0/load',
      'inside/t/group/target/0/load',
      'inside/t/group/holder/0/load',
      'inside/f/group/target/0/load',
    ].map((name) => ['shared-02/' + name, 'input 0 /a/g']),
    ['shared-ref/limits/group', 'input 0 /g'],
  ]),
};
const DEFERRED_PLACES = Object.values(DEFERRED).flatMap(Object.entries<string>);

/** The origin of a form, the review or design it was written for, is the first part of its name. */
const readOrigin = (name: unknown) => String(name).split('/')[0];

const ANSWERS = [...readModelAnswers(TABLE)];
const ORIGINS = [...new Set(ANSWERS.map(({ name }) => readOrigin(name)))];

it('names only origins and forms the table holds', () => {
  const names = new Set(ANSWERS.map(({ name }) => String(name)));
  expect(names.size).toBe(ANSWERS.length);
  expect(DEFERRED_PLACES.filter(([name]) => !names.has(name))).toEqual([]);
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
  expect({ different: Object.fromEntries(different), refused }).toEqual({
    different: Object.fromEntries(
      DEFERRED_PLACES.filter(([name]) => readOrigin(name) === origin),
    ),
    refused: REFUSED[origin] ?? {},
  });
});

it('shows every virtual group as the values of its members and the other fields as the model answers', () => {
  const groups = Object.keys(DEFERRED['shared-virtual-group']!);
  const answers = ANSWERS.filter(({ name }) => groups.includes(String(name)));
  expect(answers.length).toBe(groups.length);
  expect(
    answers.flatMap((answer) => {
      const difference = findGroupDifference(answer);
      return difference ? [`${answer.name} ${difference}`] : [];
    }),
  ).toEqual([]);
});
