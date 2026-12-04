import { expect, it, vi } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';
import { isArrayNode } from '@/schema-form/core/surface';

import { requireNode } from '../../../__tests__/scale-table/fixtures/scenarios/requireNode';
import { sourceEngine } from '../../../__tests__/scale-table/fixtures/sourceEngine';
import { LayoutShape } from '../utils/graph/settleLayout/relations/LayoutShape';
import * as resolving from '../utils/graph/settleLayout/resolveLayoutGraph';

it('keeps an exact named relation after a source edit without retaining frame coordinates', () => {
  const resolve = vi.spyOn(resolving, 'resolveLayoutGraph');
  const record = vi.spyOn(LayoutShape.prototype, 'record');
  try {
    const root = sourceEngine.create({
      type: 'object',
      properties: {
        source: { type: 'number' },
        computed: { type: 'number', controls: { derived: '../source + 1' } },
      },
    }, { source: 1, computed: 2 }, {});
    const relation = resolve.mock.results.at(-1)?.value;
    expect(relation?.frames).toHaveLength(0);
    expect(relation?.equations).toHaveLength(1);

    record.mockClear();
    requireNode(root, '/source').setValue(5);
    expect(requireNode(root, '/computed').value).toBe(6);
    expect(resolve.mock.results.at(-1)?.value).toBe(relation);
    expect(record).not.toHaveBeenCalled();
  } finally {
    record.mockRestore();
    resolve.mockRestore();
  }
});

it('rebinds a positional relation when a new array member contributes a formula', () => {
  const { root } = makeFieldNodeTree({
    type: 'object',
    properties: {
      list: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            source: { type: 'number' },
            computed: { type: 'number', controls: { derived: '../source + 1' } },
          },
        },
      },
    },
  });
  root.setValue({ list: [{ source: 1, computed: 2 }] });
  const list = root.find('/list');
  if (!list || !isArrayNode(list)) throw new Error('Expected a positional relation');

  list.insert(0, { source: 5 });
  expect(root.find('/list/0/computed')?.value).toBe(6);
  expect(root.find('/list/1/computed')?.value).toBe(2);

  const movedSource = root.find('/list/1/source');
  if (!movedSource) throw new Error('Expected the moved array member');
  movedSource.setValue(9);
  expect(root.find('/list/1/computed')?.value).toBe(10);
});
