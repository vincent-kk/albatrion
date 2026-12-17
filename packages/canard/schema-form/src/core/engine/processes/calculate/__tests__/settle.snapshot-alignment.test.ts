import { describe, expect, it } from 'vitest';

import { isTestFieldNode } from '@/schema-form/core/__tests__/fixtures/testFieldNode';
import type { TestFieldNode } from '@/schema-form/core/__tests__/fixtures/testFieldNode';
import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';
import { WriteOption } from '@/schema-form/core/engine/foundations/types/value';

import { settleFieldNodeMount as loadFieldNodeAtMount } from '../processes/translate';

describe('original load data during whole-array writes', () => {
  it('retains sparse load slots when nested arrays resize', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        a: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              x: { type: 'array', items: { type: 'string' } },
            },
          },
        },
      },
    });
    if (!isTestFieldNode(root)) throw new Error('Expected a runtime FieldNode');
    const sparse: { x: string[] }[] = [];
    sparse[1] = { x: ['1'] };
    sparse[2] = { x: [] };
    loadFieldNodeAtMount<TestFieldNode>(
      root,
      { a: sparse },
      WriteOption.Overwrite,
    );
    root.setValue({ a: [{ x: [] }, { x: ['1', '2'] }] });
    expect(Object.keys(root.find('/a')!.defaultValue as unknown[])).toEqual([
      '1',
      '2',
    ]);
  });

  it('keeps a newly written item and its arrays absent in the load data', () => {
    const { root } = makeFieldNodeTree({
      type: 'array',
      items: {
        type: 'object',
        properties: {
          tags: { type: 'array', items: { type: 'string' } },
          sub: { type: 'array', items: { type: 'string' } },
        },
      },
    });
    if (!isTestFieldNode(root)) throw new Error('Expected a runtime FieldNode');
    loadFieldNodeAtMount<TestFieldNode>(root, [], WriteOption.Overwrite);
    root.setValue([{ tags: ['x'], sub: ['y', 'z'] }]);
    expect(root.defaultValue).toEqual([]);
    expect(root.find('/0')?.defaultValue).toBeUndefined();
  });

  it('keeps an unprovided array absent after writes begin using its named path', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        rows: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              list: { type: 'array', items: { type: 'string' } },
              h: { type: 'string' },
            },
          },
        },
      },
    });
    if (!isTestFieldNode(root)) throw new Error('Expected a runtime FieldNode');
    loadFieldNodeAtMount<TestFieldNode>(root, [], WriteOption.Overwrite);
    root.setValue({ rows: [{ list: ['a'] }, { list: [] }] });
    root.setValue({ rows: [{ list: ['a', 'b'] }, { list: ['c'] }] });
    expect(root.find('/rows')!.defaultValue).toBeUndefined();
    expect(root.find('/rows/0/list')?.defaultValue).toBeUndefined();
  });

  it('keeps sibling arrays absent in the load data after a whole write', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        rows: { type: 'array', items: { type: 'string' } },
        xa: { type: 'array', items: { type: 'string' } },
      },
    });
    if (!isTestFieldNode(root)) throw new Error('Expected a runtime FieldNode');
    loadFieldNodeAtMount<TestFieldNode>(root, [], WriteOption.Overwrite);
    root.setValue({ rows: ['x'], xa: ['y', 'z'] });
    expect(root.find('/rows')!.defaultValue).toBeUndefined();
    expect(root.find('/xa')!.defaultValue).toBeUndefined();
  });
});
