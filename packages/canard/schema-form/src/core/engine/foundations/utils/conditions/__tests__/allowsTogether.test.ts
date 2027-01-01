import { expect, it } from 'vitest';

import { allowsTogether } from '../allowsTogether';
import type { Needs } from '../types/needs';

/** What a declaration needs: conditions by name, a leading `!` for one that must fail, and lists one of which has to hold. */
const needs = (names: string, ...joined: readonly (readonly Needs[])[]): Needs => ({
  fixedAnswers: new Map(names.split(' ').filter(Boolean).map((name) => [name.replace('!', ''), !name.startsWith('!')])),
  joinedNeeds: joined.map((ways) => ({ name: JSON.stringify(ways.map(({ fixedAnswers }) => [...fixedAnswers])), ways })),
});

it.each<[string, Needs, Needs, boolean]>([
  ['nothing against each other', needs('a'), needs('b'), true],
  ['the opposite of one', needs('a'), needs('!a'), false],
  ['the opposite on each way of the second', needs('a c'), needs('', [needs('!a'), needs('!c')]), false],
  ['the opposite on each way of the first', needs('', [needs('!a'), needs('!c')]), needs('a c'), false],
])('tells whether two declarations can apply together: %s', (_, known, asked, answer) => {
  expect(allowsTogether(known, asked)).toBe(answer);
});
