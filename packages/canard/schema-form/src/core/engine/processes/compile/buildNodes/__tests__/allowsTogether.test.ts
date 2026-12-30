import { expect, it } from 'vitest';

import { allowsTogether } from '../utils/nodeTypes/readStrategyCapability/allowsTogether';
import type { StrategyGates } from '../utils/nodeTypes/readStrategyCapability/readStrategyGates';

/** What a declaration needs: conditions by name, a leading `!` for one that must fail, and lists one of which has to hold. */
const needs = (names: string, ...joined: readonly (readonly StrategyGates[])[]): StrategyGates => ({
  fixed: new Map(names.split(' ').filter(Boolean).map((name) => [name.replace('!', ''), !name.startsWith('!')])),
  joined: joined.map((ways) => ({ name: JSON.stringify(ways.map(({ fixed }) => [...fixed])), ways })),
});

it.each<[string, StrategyGates, StrategyGates, boolean]>([
  ['nothing against each other', needs('a'), needs('b'), true],
  ['the opposite of one', needs('a'), needs('!a'), false],
  ['the opposite on each way of the second', needs('a c'), needs('', [needs('!a'), needs('!c')]), false],
  ['the opposite on each way of the first', needs('', [needs('!a'), needs('!c')]), needs('a c'), false],
])('tells whether two declarations can apply together: %s', (_, known, asked, answer) => {
  expect(allowsTogether(known, asked)).toBe(answer);
});
