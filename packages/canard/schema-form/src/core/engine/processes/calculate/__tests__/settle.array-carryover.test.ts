import { describe, expect, it } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';
import { mountFieldNode } from '@/schema-form/core/surface';

// filid:contract settle-array-carryover
describe('array projection carryovers', () => {
  it('26C-03 VALUE-034 keeps the trimmed slots of a load as empty items with a null source', () => {
    const { root } = makeFieldNodeTree(
      {
        type: 'object',
        properties: {
          tail: {
            type: 'array',
            items: { type: 'string' },
            options: { omitTrailingEmpty: true },
          },
        },
      },
      { snapshot: { tail: ['a', null, null] } },
    );
    mountFieldNode(root);
    expect(root.outputValue).toEqual({ tail: ['a'] });
    expect(root.find('/tail')?.children?.map((item) => item.source)).toEqual([
      'a',
      null,
      null,
    ]);
    expect(root.find('/tail')?.children).toHaveLength(3);
  });

  it('rootOutput:13 VALUE-034 emits an empty root array after load', () => {
    const { root } = makeFieldNodeTree(
      { type: 'array', items: { type: 'string' } },
      { snapshot: [] },
    );
    mountFieldNode(root);
    expect(root.value).toEqual([]);
    expect(root.outputValue).toEqual([]);
  });

  it('rootOutput:24 VALUE-034 leaves an absent leaf slot vacant', () => {
    const { root } = makeFieldNodeTree(
      { type: 'array', items: { type: 'string' } },
      { snapshot: [undefined, 'x'] },
    );
    mountFieldNode(root);
    expect(root.value).toEqual([undefined, 'x']);
    expect(root.outputValue).toEqual([undefined, 'x']);
  });

  it('rootOutput:30 VALUE-034 retains empty object item slots', () => {
    const { root } = makeFieldNodeTree(
      {
        type: 'array',
        items: {
          type: 'object',
          properties: { a: { type: 'number' } },
          options: { omitEmpty: false },
        },
      },
      { snapshot: [{}, { a: 1 }, {}] },
    );
    mountFieldNode(root);
    expect(root.value).toEqual([{}, { a: 1 }, {}]);
    expect(root.outputValue).toEqual([{}, { a: 1 }, {}]);
  });

  it('rootOutput:30 VALUE-034 trims only the trailing empty leaf slot and stores nothing for both unsupplied slots', () => {
    const { root } = makeFieldNodeTree(
      {
        type: 'array',
        items: { type: 'string' },
        options: { omitTrailingEmpty: true },
      },
      { snapshot: [undefined, 'x', undefined] },
    );
    mountFieldNode(root);
    expect(root.outputValue).toStrictEqual([undefined, 'x']);
    expect(root.children?.map((item) => item.source)).toStrictEqual([
      undefined,
      'x',
      undefined,
    ]);
  });
});
