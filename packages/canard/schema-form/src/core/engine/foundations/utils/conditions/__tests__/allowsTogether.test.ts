import { expect, it } from 'vitest';

import { allowsTogether } from '../allowsTogether';
import type { Needs } from '../types/needs';

/** What a declaration needs: conditions by name, a leading `!` for one that must fail, and lists one of which has to hold. */
const needs = (names: string, ...joined: readonly (readonly Needs[])[]): Needs => ({
  fixed: new Map(names.split(' ').filter(Boolean).map((name) => [name.replace('!', ''), !name.startsWith('!')])),
  joined: joined.map((ways) => ({ name: JSON.stringify(ways.map(({ fixed }) => [...fixed])), ways })),
});

it.each<[string, Needs, Needs, boolean]>([
  ['nothing against each other', needs('a'), needs('b'), true],
  ['the opposite of one', needs('a'), needs('!a'), false],
  ['the opposite on each way of the second', needs('a c'), needs('', [needs('!a'), needs('!c')]), false],
  ['the opposite on each way of the first', needs('', [needs('!a'), needs('!c')]), needs('a c'), false],
])('tells whether two declarations can apply together: %s', (_, known, asked, answer) => {
  expect(allowsTogether(known, asked)).toBe(answer);
});

it('takes two conditions that the caller knows to exclude each other for opposites', () => {
  const excludes = (one: string, other: string) => one[0] === other[0] && one !== other;
  expect(allowsTogether(needs('a1'), needs('a2'))).toBe(true);
  expect(allowsTogether(needs('a1'), needs('a2'), excludes)).toBe(false);
  expect(allowsTogether(needs('a1'), needs('b2'), excludes)).toBe(true);
  // One that must fail excludes nothing.
  expect(allowsTogether(needs('a1'), needs('!a2'), excludes)).toBe(true);
  expect(allowsTogether(needs('a1'), needs('', [needs('a2'), needs('a3')]), excludes)).toBe(false);
  expect(allowsTogether(needs('a1'), needs('', [needs('a2'), needs('b1')]), excludes)).toBe(true);
});
