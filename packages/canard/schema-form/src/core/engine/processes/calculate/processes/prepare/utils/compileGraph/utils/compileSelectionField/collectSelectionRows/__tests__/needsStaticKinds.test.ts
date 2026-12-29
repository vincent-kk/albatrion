import { expect, it } from 'vitest';

import type { ContributionInput } from '../../../../../../../../structures/contract/types/graphInput';
import { needsStaticKinds } from '../needsStaticKinds';

type Condition = readonly [name: string, negated?: boolean];
const count = { read: 0 };
/** A condition that counts how often its address is read. */
const gate = ([name, negated = false]: Condition) => ({
  get schemaPath() {
    count.read++;
    return name;
  },
  condition: { expression: {} },
  negated,
});
const contribute = (
  conditions: readonly Condition[],
  facts: object = {},
): ContributionInput =>
  ({
    role: 'overlay',
    declarationContext: 'conjunction',
    admissionOnly: false,
    gates: conditions.map(gate),
    ...facts,
  }) as unknown as ContributionInput;
const typed = { kinds: { names: ['number'] } };
const declares = { role: 'declaration' };

it.each<[string, readonly ContributionInput[], boolean]>([
  ['no declaration', [contribute([])], false],
  ['a declaration without a type', [contribute([], declares)], true],
  ['a declaration that states its type', [contribute([['a']], { ...declares, ...typed })], false],
  ['a type under a part of the conditions', [contribute([['a'], ['b']], declares), contribute([['b']], typed)], false],
  ['a type under one condition more', [contribute([['a']], declares), contribute([['a'], ['b']], typed)], true],
  ['a type on the other side of the condition', [contribute([['a']], declares), contribute([['a', true]], typed)], true],
  ['one condition twice', [contribute([['a']], declares), contribute([['a'], ['a']], typed)], false],
  ['a type inside an open alternative', [contribute([], declares), contribute([], { ...typed, within: [{}] })], true],
  ['a type that only an only shape gives', [contribute([], { ...declares, ...typed, declarationContext: 'declaration' })], true],
  ['a type of a copy that only admits', [contribute([], { ...declares, ...typed, admissionOnly: true })], true],
])('tells whether static kinds can win: %s', (_, contributions, expected) => {
  expect(needsStaticKinds(contributions)).toBe(expected);
});

it('answers as the comparison of every declaration with every conjunction', () => {
  let state = 7;
  const draw = (size: number) =>
    (state = (state * 48271) % 2147483647) % size;
  const answers = { true: 0, false: 0 };
  for (let round = 0; round < 3000; round++) {
    const drawn = Array.from({ length: 1 + draw(9) }, () => ({
      isTyped: draw(3) > 0,
      isDeclaration: draw(2) > 0,
      conditions: Array.from(
        { length: draw(5) },
        (): Condition => ['abcde'[draw(5)], draw(3) === 0],
      ),
    }));
    const expected = drawn.some(
      (one) =>
        one.isDeclaration &&
        !drawn.some(
          (other) =>
            other.isTyped &&
            other.conditions.every(([name, negated]) =>
              one.conditions.some((held) => held[0] === name && held[1] === negated),
            ),
        ),
    );
    answers[`${expected}`]++;
    const contributions = drawn.map(({ isTyped, isDeclaration, conditions }) =>
      contribute(conditions, { ...(isTyped && typed), ...(isDeclaration && declares) }),
    );
    expect(needsStaticKinds(contributions), JSON.stringify(drawn)).toBe(expected);
  }
  expect(Math.min(answers.true, answers.false)).toBeGreaterThan(500);
});

it('reads the conditions of each way once, however many ways there are', () => {
  // Ten choices one below the other, two each: the ways to a reference without a type, and to the type it refers to.
  const read = (choices: number) => {
    const ways = Array.from({ length: 2 ** choices }, (_, way) =>
      Array.from({ length: choices }, (_, at): Condition => [`${at}/${(way >> at) & 1}`]),
    );
    const contributions = ways.flatMap((conditions) => [
      contribute(conditions, declares),
      contribute(conditions, typed),
    ]);
    count.read = 0;
    expect(needsStaticKinds(contributions)).toBe(false);
    return count.read / (2 * ways.length * choices);
  };
  expect([read(6), read(10)].map(Math.ceil)).toEqual([1, 1]);
});
