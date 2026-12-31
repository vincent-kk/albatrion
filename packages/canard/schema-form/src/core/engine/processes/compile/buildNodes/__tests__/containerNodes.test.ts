import { expect, it } from 'vitest';

import { blueprint } from '../..';
import type { AuthoredSchema } from '../../../../foundations/types/jsonSchema';

type Schema = Record<string, unknown>;

const number = { type: 'number' };
const rows = { items: number };
const names = { properties: { e: number } };
const when = (active: string, piece: Schema): Schema => ({ ...piece, controls: { active } });

/** Read the kinds of the nodes that the pieces of a field `k` give it, in their order. */
const readKinds = (...pieces: readonly Schema[]): string[] => {
  const { root } = blueprint({
    type: 'object',
    properties: { a: number, b: number },
    allOf: pieces.map((k) => ({ properties: { k } })),
  } as AuthoredSchema);
  return root.childEntries.filter(({ name }) => name === 'k').map(({ node }) => node.kind);
};

it.each<[string, readonly Schema[], readonly string[]]>([
  ['rows and names', [rows, names], ['array', 'object']],
  ['names and rows', [names, rows], ['object', 'array']],
  ['rows of which a condition hides the names', [rows, when('/b === 1', names)], ['array', 'object']],
  // One list of types gives one node, which has a place for each of them.
  ['a type of both and rows', [{ type: ['object', 'array'] }, rows], ['union']],
  ['an object and rows, each under a condition', [when('/a === 1', { type: 'object' }), when('/b === 1', rows)], ['object', 'array']],
  // The number hides the rows only while it applies, and the list that was loaded is there before and after.
  ['rows that a type hides under a condition', [when('/b === 1', rows), when('/a === 1', number)], ['array', 'number']],
  ['rows that their own type hides', [when('/a === 1', { type: 'number', ...rows }), { title: 'k' }], ['number', 'array']],
])('has a node for each container that is written or given: %s', (_, pieces, kinds) => {
  expect(readKinds(...pieces)).toEqual(kinds);
});

it.each<[string, readonly Schema[], readonly string[]]>([
  ['names beside a list', [{ type: 'array' }, names], ['array']],
  ['rows beside an object, under a condition', [{ type: 'object' }, when('/a === 1', rows)], ['object']],
  ['rows and names beside a number', [number, rows, names], ['number']],
  ['names beside branches of scalars', [{ ...names, oneOf: [number, { type: 'string' }] }, { title: 'k' }], ['union']],
  // Whichever of the two applies, its own type hides the rows.
  ['rows that every declaration hides', [when('/a === 1', { type: 'number', ...rows }), when('/b === 1', { type: 'string' })], ['number', 'string']],
])('has none for a container that a type hides whenever the field is there: %s', (_, pieces, kinds) => {
  expect(readKinds(...pieces)).toEqual(kinds);
});
