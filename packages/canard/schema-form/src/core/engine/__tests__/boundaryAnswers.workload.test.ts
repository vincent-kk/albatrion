import { expect, it } from 'vitest';

import { findGroupDifference } from './fixtures/findGroupDifference';
import { judgeModelAnswer } from './fixtures/judgeModelAnswer';
import { readBoundaryAnswers } from './fixtures/modelAnswers';
import { TWO_WAYS_DIFFERENCES } from './fixtures/twoWaysDifferences';

/**
 * Forms the engine refuses, by origin and by the name of the refusal (`readRefusal`). An origin without a row has none. The
 * codes in capitals are schemas that contradict themselves, those under `always-true` with a literal
 * `active: true` as without it (`literalConditions.workload.test.ts`), or that break a rule for authors. The one under
 * `null-by-intersection` meets a branch that is only null beside a branch of another kind.
 */
const REFUSED: Record<string, Readonly<Record<string, number>>> = {
  'aimed-ways': {
    ALL_OF_TYPE_REDEFINITION: 6,
    TERMINAL_OPTION_UNSUPPORTED: 4,
    addressedControl: 6,
    derivedContainer: 2,
    'options.terminal': 6,
  },
  'drawn-ways': {
    ALL_OF_TYPE_REDEFINITION: 9,
    SHARED_NODE_KIND_CONFLICT: 16,
  },
  'small-ways': {
    ALL_OF_TYPE_REDEFINITION: 24,
    SHARED_NODE_KIND_CONFLICT: 49,
  },
  'mixed-alternatives': {
    union: 115,
  },
  'always-true': {
    ALL_OF_TYPE_REDEFINITION: 23,
    SHARED_NODE_KIND_CONFLICT: 60,
  },
  'branch-children': {
    array: 36,
    union: 288,
  },
  'branch-handlers': {
    SHARED_NODE_KIND_CONFLICT: 181,
  },
  'container-handlers': {
    derivedContainer: 42,
  },
  'first-layout-audit': {
    'options.terminal': 40,
  },
  'gate-audit': {
    union: 1,
  },
  'gate-review': {
    addressedControl: 18,
    union: 6,
  },
  'handler-originals': {
    array: 2,
  },
  'inferred-kind': {
    array: 40,
    union: 20,
  },
  'mixed-kinds': {
    array: 7,
  },
  'null-by-intersection': {
    SHARED_NODE_KIND_CONFLICT: 54,
  },
  'overlay-02': {
    array: 2,
    derivedContainer: 2,
    derivedItemRoot: 4,
    'options.terminal': 2,
    virtualGroup: 2,
  },
  'piece-fields': {
    addressedControl: 216,
  },
  'placed-handlers-review': {
    DISCRIMINATOR_MISMATCH: 3,
  },
  'position-laws': {
    array: 6,
    'options.terminal': 16,
  },
  'position-ownership': {
    array: 10,
    'options.terminal': 4,
    union: 60,
  },
  'recursive-positions': {
    array: 4,
  },
  'recursive-reads': {
    array: 2,
  },
  'review-shared-ref': {
    array: 69,
    derivedContainer: 13,
    derivedItemRoot: 91,
  },
  'shared-02': {
    array: 31,
    derivedContainer: 78,
    derivedItemRoot: 288,
    virtualGroup: 31,
  },
  'snapshot-review': {
    array: 8,
  },
  'structure-review': {
    array: 2,
    'options.terminal': 1,
    union: 1,
  },
  'target-names': {
    array: 48,
  },
  'turning-handlers': {
    array: 35,
    union: 30,
  },
  'two-ways': {
    ALL_OF_TYPE_REDEFINITION: 98,
    addressedControl: 128,
    derivedItemRoot: 140,
    union: 48,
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
  'number-key-beside-kept-rows': Object.fromEntries([
    ...['numbers', 'lists', 'tuple with a rest', 'tuple without a rest', 'objects'].flatMap((rows) =>
      ['plain', 'trimmed'].map((output) => [
        `hidden-rows/${rows}/${output}/nothing/place/place written meanwhile`,
        `input 2 ${rows === 'objects' ? '/r' : '/d'}`,
      ]),
    ),
    ...['fragment', 'tag'].flatMap((by) =>
      [
        ['null/child', '/seen'],
        ['null/extra', '/seen'],
        ['empty/child', '/seen'],
        ['empty/extra', '/seen'],
        ['extra/child', '/seen'],
        ['extra/extra', '/mark'],
        ['full/child', '/mark'],
        ['full/extra', '/seen'],
      ].map(([value, place]) => [`regions-values/null/true/${by}/${value}`, `input 1 ${place}`]),
    ),
  ]),
  'nothing-given-around-a-field': Object.fromEntries(
    ['rows', 'fixed', 'names'].flatMap((first) =>
      ['always', 'field', 'piece'].flatMap((declared) =>
        [
          'field/row without it',
          'piece/row',
          'piece/row without it',
        ].flatMap((given) =>
          ['same input', 'next input'].map((when, later) => [
            `originals-of-a-moved-row/${first}/${declared}/number/${given}/once/${when}`,
            `input ${2 + later + (declared === 'piece' ? 1 : 0)} /r/0/p`,
          ]),
        ),
      ),
    ),
  ),
  'push-while-a-list-shows': {
    'turning-writes/method-clear': 'input 2 Cannot clear non-array node at /p',
    'turning-writes/method-insert':
      'input 2 Cannot insert non-array node at /p',
    'turning-writes/method-move': 'input 2 Cannot remove non-array node at /p',
    'turning-writes/method-remove':
      'input 2 Cannot remove non-array node at /p',
  },
  'mixed-branch-without-a-type': Object.fromEntries(
    ['object/rows', 'object/place', 'object/list of objects', 'array/names', 'array/names, default'].map((piece) => [
      `below-a-type/${piece}/alternative/a string while /b/object/applies`,
      'input 0 UNKNOWN_JSON_SCHEMA at #/allOf/0/properties/p; Specify type explicitly for object or array branches mixed with another kind.',
    ]),
  ),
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
const DIFFERENT_PLACES = [
  ...Object.values(DEFERRED),
  ...Object.values(TWO_WAYS_DIFFERENCES),
].flatMap(Object.entries<string>);

/** The origin of a form, the review or design it was written for, is the first part of its name. */
const readOrigin = (name: unknown) => String(name).split('/')[0];

const ANSWERS = readBoundaryAnswers();
const ORIGINS = [...new Set(ANSWERS.map(({ name }) => readOrigin(name)))];

it('names only origins and forms the table holds', () => {
  const names = new Set(ANSWERS.map(({ name }) => String(name)));
  expect(DIFFERENT_PLACES.filter(([name]) => !names.has(name))).toEqual([]);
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
      DIFFERENT_PLACES.filter(([name]) => readOrigin(name) === origin),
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
