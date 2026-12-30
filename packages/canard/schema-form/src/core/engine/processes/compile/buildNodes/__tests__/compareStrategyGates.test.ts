import { describe, expect, it } from 'vitest';

import {
  allowsTogether,
  implies,
} from '../utils/nodeTypes/readStrategyCapability/compareStrategyGates';
import type { StrategyGates } from '../utils/nodeTypes/readStrategyCapability/readStrategyGates';

/** What a declaration needs: conditions by name, a leading `!` for one that must fail, and lists one of which has to hold. */
const needs = (names: string, ...joined: readonly (readonly StrategyGates[])[]): StrategyGates => ({
  fixed: new Map(names.split(' ').filter(Boolean).map((name) => [name.replace('!', ''), !name.startsWith('!')])),
  joined: joined.map((ways) => ({ name: nameWays(ways), ways })),
});
/** One name for one list. */
const lists: (readonly StrategyGates[])[] = [];
const nameWays = (ways: readonly StrategyGates[]): string => {
  if (!lists.includes(ways)) lists.push(ways);
  return `ways ${lists.indexOf(ways)}`;
};

describe('whether a declaration applies whenever another one does', () => {
  const either = [needs('a'), needs('b')];
  it.each<[string, StrategyGates, StrategyGates, boolean]>([
    ['the same condition', needs('a c'), needs('a'), true],
    ['one way of several', needs('a'), needs('', either), true],
    ['one that each way states', needs('', [needs('a c'), needs('b c')]), needs('c'), true],
    ['another way of the same ones for each', needs('', [needs('a c'), needs('b d')]), needs('', either), true],
    ['one that a way does not state', needs('', [needs('a c'), needs('d')]), needs('', either), false],
    ['one that all ways have beside those of each', needs('e', either), needs('', [needs('a e'), needs('b e')]), true],
    ['ways that lead through others', needs('', [needs('x', either), needs('y', either)]), needs('', either), true],
  ])('%s', (_, known, asked, answer) => {
    expect(implies(known, asked)).toBe(answer);
  });

  it('is asked once for each way, so forty levels of two ways end', () => {
    let ways = either;
    for (let level = 0; level < 40; level++)
      ways = [needs(`l${level}`, ways), needs(`r${level}`, ways)];
    expect(implies(needs('', ways), needs('', either))).toBe(true);
    expect(implies(needs('', ways), needs('z'))).toBe(false);
  });
});

it.each<[string, StrategyGates, StrategyGates, boolean]>([
  ['nothing against each other', needs('a'), needs('b'), true],
  ['the opposite of one', needs('a'), needs('!a'), false],
  ['the opposite on each way of the second', needs('a c'), needs('', [needs('!a'), needs('!c')]), false],
  ['the opposite on each way of the first', needs('', [needs('!a'), needs('!c')]), needs('a c'), false],
])('tells whether two declarations can apply together: %s', (_, known, asked, answer) => {
  expect(allowsTogether(known, asked)).toBe(answer);
});
