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
  'gated-shapes': {
    'controls.inject': 400,
    ref: 160,
  },
  'gate-review': {
    addressedControl: 18,
    ref: 13,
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
    ref: 6,
  },
  'overlay-02': {
    array: 2,
    arrayProperties: 1,
    derivedContainer: 2,
    derivedItemRoot: 4,
    'options.terminal': 2,
    ref: 15,
    virtualGroup: 2,
  },
  'position-laws': {
    array: 6,
    'controls.inject': 1,
    'options.terminal': 16,
    ref: 6,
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
    'controls.inject': 5,
    ref: 39,
  },
  'review-judge': {
    'controls.inject': 24,
    ref: 6,
  },
  'reference-settings': {
    ref: 11,
  },
  'row-law': {
    'controls.inject': 167,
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
  'inject-undeclared-name': Object.fromEntries(
    [
      'root',
      'object',
      'object without a value',
      'object that is null',
      'row',
      'object in a row',
      'name over an existing key',
      'cleared',
      'below an undeclared name',
      'below an undeclared object',
      'below a number',
      'row beyond the length',
      'row of a list without a value',
      'beside a declared target',
    ].map((name) => [
      'undeclared-name/' + name,
      'input 1 Injection target missing at #/properties/go/controls/inject',
    ]),
  ),
  'recursive-tuple-and-rest': {
    'recursive-reads/tuple and rest are one definition, two rows at once':
      'input 1 No parent record or child entry for an arriving lifetime at /n/0/n/1',
    'recursive-reads/tuple and rest are one definition, then another input':
      'input 1 No parent record or child entry for an arriving lifetime at /n/0/n/1',
  },
  'mixed-position-formula': {
    'structure-review/mixed-position-formula': 'input 0 /see',
  },
  'object-replaces-list': {
    'mixed-kinds/object-replaces-list':
      "input 1 Cannot read properties of undefined (reading 'segments')",
  },
  'mixed-name-formula': {
    'structure-review/mixed-name-formula':
      "input 2 Cannot read properties of undefined (reading 'segments')",
  },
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
