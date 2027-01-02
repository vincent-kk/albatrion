import { expect, it } from 'vitest';

import { FormErrorCode } from '../../../../../../errors';
import type { BlueprintSchema } from '../../../../structures/blueprint';
import { blueprint } from '../../compile';

const when = (active: string, piece: object) => ({
  ...piece,
  controls: { active },
});
const object = { type: 'object', properties: { m: { type: 'number' } } };
const number = { type: 'number' };
const string = { type: 'string' };

/** The kinds a form has at `/p`, one for each node. */
const readKinds = (schema: object): readonly string[] =>
  blueprint({ type: 'object', ...schema } as BlueprintSchema, {})
    .nodes.filter(({ path }) => path === '/p')
    .map(({ kind }) => kind);

/** `/p` by two conditional declarations, the second one a string. */
const beside = (p: object) => ({
  allOf: [
    when('./e === 0', { properties: { p } }),
    when('./e === 1', { properties: { p: string } }),
  ],
});

it.each([
  { name: 'a piece', p: { allOf: [when('../a === 1', object)] } },
  {
    name: 'a piece of a piece',
    p: { allOf: [{ title: 'x', allOf: [when('../a === 1', object)] }] },
  },
  {
    name: 'a piece below a condition',
    p: { allOf: [when('../a === 1', { allOf: [{ title: 'x' }, object] })] },
  },
  {
    name: 'a branch with a condition',
    p: { oneOf: [when('../a === 1', object)] },
  },
  {
    name: 'a piece that states properties only',
    p: { allOf: [when('../a === 1', { properties: object.properties })] },
  },
])('gives an untyped field the kind of $name', ({ p }) => {
  expect(readKinds({ properties: { p } })).toEqual(['object']);
  expect(readKinds(beside(p))).toEqual(['object', 'string']);
});

it('gives an untyped field the kinds of all its conditional pieces, and an input for each', () => {
  const p = {
    allOf: [when('../a === 1', number), when('../a === 2', string)],
  };
  expect(readKinds({ properties: { p } })).toEqual(['union', 'number', 'string']);
  expect(readKinds(beside(p))).toEqual(['number', 'string']);
});

it('lets the pieces of a typed declaration only narrow it', () => {
  const p = { ...number, allOf: [when('../a === 1', object)] };
  expect(readKinds({ properties: { p } })).toEqual(['number']);
  expect(readKinds(beside(p))).toEqual(['number', 'string']);
});

it('refuses a field to which no piece gives a kind', () => {
  const p = { allOf: [when('../a === 1', { title: 'x' })] };
  expect(() => readKinds({ properties: { p } })).toThrow(
    expect.objectContaining({ code: FormErrorCode.UnknownJsonSchema }),
  );
});

/** A field `kind` that a tag reads before the field is built, so that nothing has refused a circle of fragments yet. */
const byTag = (kind: object, $defs: object) => () =>
  readKinds({
    $defs,
    properties: {
      p: {
        type: 'object',
        controls: { discriminator: 'kind' },
        oneOf: [
          { properties: { kind: { const: 'v', ...kind } } },
          { properties: { kind: { const: 'z' } } },
        ],
      },
    },
  });
const refer = (name: string) => ({ $ref: `#/$defs/${name}` });

it.each([
  {
    name: 'itself',
    kind: refer('B'),
    $defs: { B: { anyOf: [string, refer('B')] } },
    code: FormErrorCode.CircularFragment,
  },
  {
    name: 'itself alone',
    kind: refer('B'),
    $defs: { B: { anyOf: [refer('B')] } },
    code: FormErrorCode.UnknownJsonSchema,
  },
  {
    name: 'itself through a part beside it',
    kind: { allOf: [refer('A'), refer('B')] },
    $defs: { A: { anyOf: [refer('B')] }, B: { anyOf: [refer('A')] } },
    code: FormErrorCode.UnknownJsonSchema,
  },
])('ends at a branch that contains $name', ({ kind, $defs, code }) => {
  expect(byTag(kind, $defs)).toThrow(expect.objectContaining({ code }));
});

it('reads a definition in a branch that is a part beside the branch as well', () => {
  const shared = { anyOf: [string] };
  const kind = { allOf: [{ anyOf: [refer('B')] }, refer('B')] };
  expect(byTag(kind, { B: shared })()).toEqual(['object']);
});
