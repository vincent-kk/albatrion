import { describe, expect, it } from 'vitest';

import { isTestFieldNode } from '@/schema-form/core/__tests__/fixtures/testFieldNode';
import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';
import { WriteOption } from '@/schema-form/core/engine/types/value';
import { type ArrayNode, mountFieldNode } from '@/schema-form/core/surface';

import { readRetainedSlotSource } from './fixtures/readRetainedSlotSource';

const makeRecordTree = (...args: Parameters<typeof makeFieldNodeTree>) => {
  const tree = makeFieldNodeTree(...args);
  if (!isTestFieldNode(tree.root))
    throw new Error('Expected a runtime FieldNode');
  const root = tree.root;
  return { ...tree, root };
};

// filid:contract settle-array-legacy-ports
describe('array legacy contract ports', () => {
  it('VALUE-034 exposes an empty nested array on load before child writes', () => {
    const { root } = makeRecordTree(
      {
        type: 'object',
        properties: {
          list: { type: 'array', items: { type: 'string' } },
        },
      },
      { snapshot: {} },
    );
    mountFieldNode(root);
    const list = root.find('/list')!;
    expect(list.value).toEqual([]);
    expect(list.outputValue).toBeUndefined();
    list.setValue(['a']);
    expect(list.value).toEqual(['a']);
    expect(root.value).toEqual({ list: ['a'] });
  });

  it('VALUE-034 WRITE-022 LANDING-171 keeps a loaded empty nested array empty', () => {
    const { root } = makeRecordTree(
      {
        type: 'object',
        properties: {
          items: {
            type: 'array',
            minItems: 3,
            items: { type: 'number', default: 0 },
          },
        },
      },
      { snapshot: { items: [] } },
    );
    mountFieldNode(root);
    const items = root.find('/items')!;
    expect(items.value).toEqual([]);
    expect(items.outputValue).toBeUndefined();
    expect(root.value).toEqual({});
  });

  it('VALUE-034 WRITE-022 preserves a loaded partial array without minItems fill', () => {
    const { root } = makeRecordTree(
      {
        type: 'object',
        properties: {
          items: {
            type: 'array',
            minItems: 5,
            items: { type: 'number', default: 0 },
          },
        },
      },
      { snapshot: { items: [1, 2] } },
    );
    mountFieldNode(root);
    expect(root.find('/items')?.value).toEqual([1, 2]);
    expect(root.value).toEqual({ items: [1, 2] });
  });

  it('VALUE-034 WRITE-022 leaves minItems unfilled on an empty load', () => {
    const { root } = makeRecordTree(
      {
        type: 'object',
        properties: {
          list: {
            type: 'array',
            minItems: 2,
            items: { type: 'string', default: 'S' },
          },
        },
      },
      { snapshot: {} },
    );
    mountFieldNode(root);
    expect(root.find('/list')?.value).toEqual([]);
    expect(root.value).toEqual({});
  });

  it.each([false, true])(
    'VALUE-034 WRITE-022 LANDING-155 clears minItems array terminal=%s',
    (terminal) => {
      const { root } = makeRecordTree(
        {
          type: 'object',
          properties: {
            list: {
              type: 'array',
              minItems: 2,
              options: { terminal },
              items: { type: 'string', default: 'S' },
            },
          },
        },
        { snapshot: { list: ['S', 'S'] } },
      );
      mountFieldNode(root);
      const list = root.find('/list')!;
      expect(list.value).toEqual(['S', 'S']);
      (list as ArrayNode).clear();
      expect(list.value).toEqual([]);
      expect(root.value).toEqual({});
      list.resetSubtree();
      expect(list.value).toEqual(terminal ? ['S', 'S'] : []);
    },
  );

  it('VALUE-034 keeps two empty virtual aggregation slots before input', () => {
    const { root } = makeRecordTree(
      {
        type: 'object',
        properties: {
          startDate: { type: 'string' },
          endDate: { type: 'string' },
        },
        options: { virtual: { period: { fields: ['startDate', 'endDate'] } } },
      },
      { snapshot: {} },
    );
    mountFieldNode(root);
    const period = root.find('/period')!;
    expect(period.value).toEqual([undefined, undefined]);
    expect(period.children).toEqual([
      root.find('/startDate'),
      root.find('/endDate'),
    ]);
    expect(period.find('/period/startDate')).toBe(root.find('/startDate'));
    expect(root.outputValue).toEqual({});
  });

  it('VALUE-034 18C-21 clears referenced fields through virtual Overwrite', () => {
    const { root } = makeRecordTree(
      {
        type: 'object',
        properties: {
          startDate: { type: 'string' },
          endDate: { type: 'string' },
        },
        options: { virtual: { period: { fields: ['startDate', 'endDate'] } } },
      },
      { snapshot: { startDate: '2021-04-01', endDate: '2021-04-02' } },
    );
    mountFieldNode(root);
    root.find('/period')!.setValue(undefined, WriteOption.Overwrite);
    expect(root.find('/startDate')?.value).toBeUndefined();
    expect(root.find('/endDate')?.value).toBeUndefined();
    expect(root.find('/period')?.value).toEqual([undefined, undefined]);
    expect(root.outputValue).toEqual({});
  });

  it('VALUE-034 stores an unsupplied push slot as an empty item with a null source when items has no default', () => {
    const { root } = makeRecordTree({
      type: 'array',
      items: { type: 'string' },
    });
    expect((root as ArrayNode).push()).toBe(1);
    expect(root.children?.map((item) => item.source)).toEqual([null]);
    expect(root.value).toEqual([null]);
    expect(root.outputValue).toEqual([null]);
  });

  it('GOAL-074 restores the trimmed slots and their null sources after branch reactivation', () => {
    const { root } = makeRecordTree({
      type: 'object',
      properties: {
        active: { type: 'boolean' },
        tail: {
          type: 'array',
          controls: { active: '../active' },
          items: { type: 'string' },
          options: { omitTrailingEmpty: true },
        },
      },
    });
    root.setValue({ active: true, tail: ['a', null, null] });
    expect(root.outputValue).toEqual({ active: true, tail: ['a'] });
    root.find('/active')?.setValue(false);
    expect(readRetainedSlotSource(root, '/tail', 'array')).toEqual([
      'a',
      null,
      null,
    ]);
    root.find('/active')?.setValue(true);
    expect(root.find('/tail')?.children?.map((item) => item.source)).toEqual([
      'a',
      null,
      null,
    ]);
    expect(root.find('/tail')?.children).toHaveLength(3);
    expect(root.outputValue).toEqual({ active: true, tail: ['a'] });
  });
});
