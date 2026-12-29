import { describe, expect, it } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';

import type { BlueprintSchema } from '../../../structures/blueprint';

const number = { type: 'number' };
const D = { $ref: '#/$defs/D' };
const E = { $ref: '#/$defs/E' };
const list = { type: 'array', items: D };
const $defs = { D: number, E: { type: 'object', properties: { m: list } } };

/** A branch that a tag chooses, with what it brings to `p`. */
const branch = (kind: number, p?: object) => ({
  properties: { kind: { ...number, const: kind }, ...(p && { p }) },
});
const tagged = (oneOf: object[], more: object = {}) => ({
  type: 'object',
  controls: { discriminator: 'kind' },
  oneOf,
  ...more,
});
/** The addresses of the errors of the branches for a tag that matches none of them. */
const listConsts = (union: string) =>
  [0, 1].map((at) => `${union}/oneOf/${at}/properties/kind/const`);

/** Open a form, and read which errors a field shows for a value of the form. */
const open = (schema: object) => {
  const { root } = makeFieldNodeTree({ ...schema, $defs } as BlueprintSchema);
  return async (value: object, path = '/kind') => {
    root.setValue(value);
    await root.validate();
    return root.find(path)!.errors.map(({ schemaPath }) => schemaPath);
  };
};

/**
 * The oracle of the routing tests takes the chosen branch from the evidence judged here, so the expectations are written out:
 * a tag shows the errors of every branch while none is chosen, and those of no other branch while one is.
 */
describe('the errors of a tag whose branches bring one definition', () => {
  it.each<[string, object, object]>([
    [
      'beside a way without a condition',
      tagged([branch(0, list), branch(1)], { properties: { p: list } }),
      [1],
    ],
    [
      'beside a piece',
      tagged([branch(0, list), branch(1)], {
        allOf: [{ properties: { p: list } }],
      }),
      [1],
    ],
    [
      'below a definition',
      tagged([branch(0, E), branch(1)], { properties: { p: E } }),
      { m: [1] },
    ],
  ])('are all shown while no branch is chosen: %s', async (_, schema, p) => {
    const read = open(schema);
    expect(await read({ kind: 2, p })).toEqual(listConsts('#'));
    expect(await read({ kind: 0, p })).toEqual([]);
    expect(await read({ kind: 2, p })).toEqual(listConsts('#'));
  });

  it('are those of no other branch while one is chosen', async () => {
    const read = open(tagged([branch(0, list), branch(1, list)]));
    expect(await read({ kind: 0, p: ['u'] })).toEqual([]);
    expect(await read({ kind: 1, p: ['u'] })).toEqual([]);
    expect(await read({ kind: 2, p: ['u'] })).toEqual(listConsts('#'));
  });

  it('follow the branch of their own place where two places share a template', async () => {
    const read = open({
      type: 'object',
      properties: {
        left: tagged([branch(1, list), branch(3)], { properties: { p: list } }),
        right: tagged([branch(3), branch(2, list)], { properties: { p: list } }),
      },
    });
    const chosen = {
      left: { kind: 1, p: ['u'] },
      right: { kind: 2, p: ['u'] },
    };
    expect(await read(chosen, '/left/kind')).toEqual([]);
    expect(await read(chosen, '/right/kind')).toEqual([]);
    const half = { ...chosen, right: { kind: 9, p: ['u'] } };
    expect(await read(half, '/left/kind')).toEqual([]);
    expect(await read(half, '/right/kind')).toEqual(
      listConsts('#/properties/right'),
    );
  });
});
