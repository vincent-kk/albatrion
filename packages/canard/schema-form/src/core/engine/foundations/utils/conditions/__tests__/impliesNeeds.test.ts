import { describe, expect, it } from 'vitest';

import { impliesNeeds } from '../impliesNeeds';
import type { Needs } from '../types/needs';

/** What a declaration needs: conditions by name, a leading `!` for one that must fail, and lists one of which has to hold. */
const needs = (names: string, ...joined: readonly (readonly Needs[])[]): Needs => ({
  fixed: new Map(names.split(' ').filter(Boolean).map((name) => [name.replace('!', ''), !name.startsWith('!')])),
  joined: joined.map((ways) => ({ name: nameWays(ways), ways })),
});
/** One name for one list. */
const lists: (readonly Needs[])[] = [];
const nameWays = (ways: readonly Needs[]): string => {
  if (!lists.includes(ways)) lists.push(ways);
  return `ways ${lists.indexOf(ways)}`;
};

describe('whether a declaration applies whenever another one does', () => {
  const either = [needs('a'), needs('b')];
  it.each<[string, Needs, Needs, boolean]>([
    ['the same condition', needs('a c'), needs('a'), true],
    ['one way of several', needs('a'), needs('', either), true],
    ['one that each way states', needs('', [needs('a c'), needs('b c')]), needs('c'), true],
    ['another way of the same ones for each', needs('', [needs('a c'), needs('b d')]), needs('', either), true],
    ['one that a way does not state', needs('', [needs('a c'), needs('d')]), needs('', either), false],
    ['one that all ways have beside those of each', needs('e', either), needs('', [needs('a e'), needs('b e')]), true],
    ['one that a way states with what stands around it', needs('', [needs('s', [needs('x'), needs('y')]), needs('d')]), needs('', [needs('d'), needs('s x'), needs('s y')]), true],
    ['one that takes the conditions of two levels', needs('a', [needs('c', [needs('f'), needs('a d')]), needs('c d')]), needs('', [needs('f'), needs('d c')]), true],
    ['one that a contradiction leaves alone', needs('d', [needs('!b'), needs('!d')]), needs('!b'), true],
    ['ways that lead through others', needs('', [needs('x', either), needs('y', either)]), needs('', either), true],
  ])('%s', (_, known, asked, answer) => {
    expect(impliesNeeds(known, asked)).toBe(answer);
  });

  it('is asked once for each way, so forty levels of two ways end', () => {
    let ways = either;
    for (let level = 0; level < 40; level++)
      ways = [needs(`l${level}`, ways), needs(`r${level}`, ways)];
    expect(impliesNeeds(needs('', ways), needs('', either))).toBe(true);
    expect(impliesNeeds(needs('', ways), needs('z'))).toBe(false);
  });
});

it('answers as every way written out, and never yes where these say no', () => {
  let state = 11;
  const draw = (size: number) => (state = (state * 48271) % 2147483647) % size;
  const compose = (depth: number, pool: (readonly Needs[])[]): Needs => {
    const names = Array.from({ length: draw(3) }, () => (draw(4) === 0 ? '!' : '') + 'abcd'[draw(4)]);
    if (depth === 0 || draw(5) < 2) return needs(names.join(' '));
    const ways = pool.length > 0 && draw(5) < 2
      ? pool[draw(pool.length)]
      : Array.from({ length: 2 + draw(2) }, () => compose(depth - 1, pool));
    pool.push(ways);
    return needs(names.join(' '), ways);
  };
  /** Every way through all joined conditions, without those that contradict themselves. */
  const writeOut = ({ fixed, joined }: Needs): readonly ReadonlyMap<string, boolean>[] =>
    joined.reduce<readonly ReadonlyMap<string, boolean>[]>(
      (all, { ways }) =>
        all.flatMap((held) =>
          ways.flatMap(writeOut).flatMap((way) =>
            [...way].some(([name, polarity]) => held.get(name) === !polarity)
              ? []
              : [new Map([...held, ...way])],
          ),
        ),
      [fixed],
    );
  const countWays = ({ joined }: Needs): number =>
    joined.reduce((count, { ways }) => count * ways.reduce((sum, way) => sum + countWays(way), 0), 1);
  const answers = { true: 0, false: 0 };
  const wrong: string[] = [];
  let unproved = 0;
  for (let round = 0; round < 6000; round++) {
    const pool: (readonly Needs[])[] = [];
    const [known, asked] = [compose(2, pool), compose(2, pool)];
    const [ways, targets] = [writeOut(known), writeOut(asked)];
    if (!ways.length || !targets.length) continue;
    const expected = ways.every((held) =>
      targets.some((target) => [...target].every(([name, polarity]) => held.get(name) === polarity)),
    );
    answers[`${expected}`]++;
    const answer = impliesNeeds(known, asked);
    // A way can end at two conditions that exclude each other and that nothing asks for.
    if (expected && !answer && ways.length < countWays(known)) unproved++;
    else if (answer !== expected)
      wrong.push(JSON.stringify([ways, targets].map((all) => all.map((each) => [...each]))));
  }
  expect(Math.min(answers.true, answers.false)).toBeGreaterThan(1000);
  expect(wrong).toEqual([]);
  expect(unproved).toBeLessThan(5);
});
