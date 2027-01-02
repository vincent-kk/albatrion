import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { type FieldNode, SetValueOption } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';

const NUMBER = { type: 'number' };
const ROW = { type: 'object', properties: { a: NUMBER } };

/** Open a form whose `p` is a list while `on` is 1, and a field without a type while it is 0. */
const open = (list: object, load: object, follower: object = { enum: [1, 2] }, inject?: (value: unknown) => object | undefined) =>
  nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { on: NUMBER, w: { ...NUMBER, ...(inject && { controls: { inject } }) } },
      allOf: [
        { controls: { active: './on === 1' }, properties: { p: { type: 'array', ...list } } },
        { controls: { active: './on === 0' }, properties: { p: follower } },
      ],
    } as AuthoredSchema,
    defaultValue: load as never,
  }) as FieldNode;
const turn = (root: FieldNode, on: number) => {
  root.find('/on')!.setValue(on as never);
  return root.find('/p')!.value;
};
/** An empty place of a list. */
const NONE = undefined;

/** Every value is the answer of the Lean model; the table `hidden-rows` holds the wide forms. */
describe('the rows of a list while its address shows another kind', () => {
  it.each([
    ['a leaf', { enum: [1, 2] }],
    ['an object', { properties: { k: NUMBER } }],
  ])('are empty places of the value that %s shows, and come back with what they had', (_, follower) => {
    const root = open({ items: NUMBER }, { on: 1, p: [1, 2] }, follower);
    root.find('/p/0')!.setValue(4 as never);
    expect(turn(root, 0)).toEqual([NONE, NONE]);
    expect(turn(root, 1)).toEqual([4, 2]);
    expect(turn(root, 0)).toEqual([NONE, NONE]);
    expect(turn(root, 1)).toEqual([4, 2]);
  });

  it('leave the list what it has itself', () => {
    const root = open({ prefixItems: [NUMBER] }, { on: 1, p: [1, 9] });
    expect(turn(root, 0)).toEqual([NONE, 9]);
    expect(turn(root, 1)).toEqual([1, 9]);
  });

  it('are hidden with all that lies in them', () => {
    const root = open({ items: ROW }, { on: 1, p: [{ a: 1, z: 5 }] });
    expect(turn(root, 0)).toEqual([NONE]);
    expect(turn(root, 1)).toEqual([{ a: 1, z: 5 }]);
  });

  it('belong to the value when the input that turns the kind brings them', () => {
    const root = open({ items: NUMBER }, { on: 1, p: [1, 2] });
    root.setValue({ on: 0, p: [3] } as never, SetValueOption.Merge);
    expect(root.find('/p')!.value).toEqual([3]);
    expect(turn(root, 1)).toEqual([NONE]);
  });

  it.each([
    ['a leaf', { enum: [1, 2] }],
    ['an object', { properties: { k: NUMBER } }],
  ])('keep their fields when a handler edits the value that %s shows', (_, follower) => {
    const root = open({ prefixItems: [NUMBER] }, { on: 1, p: [1, 9] }, follower, (value) =>
      value === 1 ? { '../p/0': 7, '../p/1': 8 } : undefined,
    );
    turn(root, 0);
    root.find('/w')!.setValue(1 as never);
    expect(root.find('/p')!.value).toEqual([7, 8]);
    expect(turn(root, 1)).toEqual([1, 8]);
  });

  it('do not hide a key with the number of a row from what reads it', () => {
    const inject = (value: unknown) => (value === 1 ? { '../p/0': 4 } : undefined);
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: {
          on: NUMBER,
          w: { ...NUMBER, controls: { inject } },
          read: { ...NUMBER, controls: { derived: '../p/0' } },
        },
        allOf: [
          { controls: { active: './on === 1' }, properties: { p: { type: 'array', items: NUMBER } } },
          { controls: { active: './p/0 === 4' }, properties: { shown: { type: 'string', default: 'yes' } } },
        ],
      } as AuthoredSchema,
      defaultValue: { on: 1, p: [1, 2] } as never,
    }) as FieldNode;
    root.find('/on')!.setValue(0 as never);
    root.find('/w')!.setValue(1 as never);
    expect(root.value).toEqual({ on: 0, w: 1, read: 4, p: { 0: 4 }, shown: 'yes' });
  });
});
