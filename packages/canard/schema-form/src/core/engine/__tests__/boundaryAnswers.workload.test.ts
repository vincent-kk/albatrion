import { describe, expect, it } from 'vitest';

import { divideForms } from './fixtures/divideForms';
import { findGroupDifference } from './fixtures/findGroupDifference';
import { judgeModelAnswer } from './fixtures/judgeModelAnswer';
import { readBoundaryAnswers } from './fixtures/modelAnswers';
import { takeTableShare } from './fixtures/takeTableShare';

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
  'always-true': {
    ALL_OF_TYPE_REDEFINITION: 23,
    SHARED_NODE_KIND_CONFLICT: 50,
  },
  'branch-handlers': {
    SHARED_NODE_KIND_CONFLICT: 181,
  },
  'container-handlers': {
    derivedContainer: 42,
  },
  'drawn-ways': {
    ALL_OF_TYPE_REDEFINITION: 9,
    SHARED_NODE_KIND_CONFLICT: 7,
  },
  'first-layout-audit': {
    'options.terminal': 40,
  },
  'gate-review': {
    addressedControl: 18,
  },
  'null-by-intersection': {
    SHARED_NODE_KIND_CONFLICT: 36,
  },
  'overlay-02': {
    derivedContainer: 2,
    derivedItemRoot: 4,
    'options.terminal': 2,
    virtualGroup: 2,
  },
  partners: {
    ALL_OF_TYPE_REDEFINITION: 27,
  },
  'piece-fields': {
    addressedControl: 216,
  },
  'placed-handlers-review': {
    DISCRIMINATOR_MISMATCH: 3,
  },
  'position-laws': {
    'options.terminal': 16,
  },
  'position-ownership': {
    'options.terminal': 4,
  },
  'review-shared-ref': {
    derivedContainer: 13,
    derivedItemRoot: 91,
  },
  'shared-02': {
    derivedContainer: 78,
    derivedItemRoot: 288,
    virtualGroup: 31,
  },
  'small-ways': {
    ALL_OF_TYPE_REDEFINITION: 24,
    SHARED_NODE_KIND_CONFLICT: 21,
  },
  'structure-review': {
    'options.terminal': 1,
  },
  'two-ways': {
    ALL_OF_TYPE_REDEFINITION: 98,
    addressedControl: 128,
    derivedItemRoot: 140,
  },
  'types-left-out': {
    ALL_OF_TYPE_REDEFINITION: 26,
    SHARED_NODE_KIND_CONFLICT: 130,
  },
};

/**
 * Forms whose answer the engine does not give yet, with the first place where it differs, by cause: a name of
 * KNOWN-DEFECTS.md (step 02 or 03).
 */
const DEFERRED: Record<string, Readonly<Record<string, string>>> = {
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
const DIFFERENT_PLACES = Object.values(DEFERRED).flatMap(
  Object.entries<string>,
);

/** The input and the place where a form differs, by its name. */
const PLACE_BY_NAME = new Map(DIFFERENT_PLACES);

/** The origin of a form, the review or design it was written for, is the first part of its name. */
const readOrigin = (name: unknown) => String(name).split('/')[0];

const ANSWERS = readBoundaryAnswers();
/** How many forms each origin has. */
const SIZES = new Map<string, number>();
for (const { name } of ANSWERS)
  SIZES.set(readOrigin(name), (SIZES.get(readOrigin(name)) ?? 0) + 1);
const ORIGINS = [...SIZES.keys()];

it('names only origins and forms the table holds', () => {
  const names = new Set(ANSWERS.map(({ name }) => String(name)));
  expect(DIFFERENT_PLACES.filter(([name]) => !names.has(name))).toEqual([]);
  expect(
    Object.keys(REFUSED).filter((origin) => !ORIGINS.includes(origin)),
  ).toEqual([]);
});

/** The long origins first, so that they fall to different shares. */
const BY_SIZE = [...ORIGINS].sort(
  (one, other) => SIZES.get(other)! - SIZES.get(one)!,
);

describe.each(takeTableShare(BY_SIZE))('the forms of %s', (origin) => {
  const { parts, names, judged } = divideForms(
    ANSWERS.filter(({ name }) => readOrigin(name) === origin),
  );
  const refused: Record<string, number> = {};

  it.each(parts)('settle as the model answers, from %s on', (_, forms) => {
    const different = new Map<string, string>();
    const expected = new Map<string, string>();
    for (const answer of forms) {
      const name = String(answer.name);
      const place = PLACE_BY_NAME.get(name);
      if (place) expected.set(name, place);
      const verdict = judgeModelAnswer(answer);
      if (verdict.kind === 'refused')
        refused[verdict.refusal] = (refused[verdict.refusal] ?? 0) + 1;
      else if (verdict.kind === 'different')
        different.set(
          name,
          `input ${verdict.index} ${verdict.error ?? verdict.path}`,
        );
    }
    expect(Object.fromEntries(different)).toEqual(Object.fromEntries(expected));
  });

  /** Counted by the tests above, so it holds only when all of them run. */
  it('are all judged, and refused as often as listed', () => {
    expect(judged).toEqual(names);
    expect(refused).toEqual(REFUSED[origin] ?? {});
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
