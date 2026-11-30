import { afterEach, describe, expect, it, vi } from 'vitest';

import type { DispatchTestNode } from '../../__tests__/fixtures/createDispatchTree';
import { WriteOption } from '../../types/value';
import {
  dispatchBatch,
  dispatchPop,
  dispatchPush,
  dispatchSetValue,
  dispatchVisitSubtree,
} from '../../write';
import { compareArrayAppend } from './fixtures/compareArrayAppend';

afterEach(() => vi.restoreAllMocks());



describe('append admission declines and the general path settles', () => {
  it('a push at the tuple prefix length takes the append path and one beyond it stays on it', () => {
    compareArrayAppend(
      {
        type: 'array',
        prefixItems: [{ type: 'string' }, { type: 'number' }],
        items: { type: 'boolean' },
      },
      ['a', 1],
      [
        { apply: (root) => dispatchPush(root, true), append: true },
        { apply: (root) => dispatchPush(root, false), append: true },
      ],
    );
  });

  it('a detached array write is inert and the next live operation is admitted', () => {
    let popped: DispatchTestNode | undefined;
    compareArrayAppend(
      {
        type: 'array',
        items: { type: 'array', items: { type: 'number' } },
      },
      [[1], [2]],
      [
        {
          apply: (root) => {
            popped = root.children![1];
            return dispatchPop(root);
          },
          append: false,
        },
        { apply: () => dispatchPush(popped!, 5), append: false },
        {
          apply: (root) => {
            expect(root.runtime.misfitPaths.size).toBe(0);
            return dispatchPush(root, [6]);
          },
          append: true,
        },
      ],
    );
  });

  it('a non-root empty array whose output value is omitted, until it holds an item', () => {
    compareArrayAppend(
      {
        type: 'object',
        properties: { rows: { type: 'array', items: { type: 'number' } } },
      },
      { rows: [] },
      [
        {
          apply: (root) => dispatchPush(root.__childrenByName__!.rows, 1),
          append: false,
        },
        {
          apply: (root) => dispatchPush(root.__childrenByName__!.rows, 2),
          append: true,
        },
      ],
      (root) => root.__childrenByName__!.rows,
    );
  });

  it('a retained misfit and a wrong-kind host source', () => {
    compareArrayAppend(
      { type: 'array', items: { type: 'number' } },
      [1],
      [
        {
          apply: (root) =>
            dispatchSetValue(root.children![0], 'text', WriteOption.Overwrite),
          append: false,
        },
        { apply: (root) => dispatchPush(root, 2), append: false },
        {
          apply: (root) => dispatchSetValue(root, null, WriteOption.Overwrite),
          append: false,
        },
        { apply: (root) => dispatchPush(root, 3), append: false },
      ],
    );
  });

  it('batch and visit walks keep marking the push', () => {
    compareArrayAppend(
      { type: 'array', items: { type: 'number' } },
      [1],
      [
        {
          apply: (root) => dispatchBatch(root, () => dispatchPush(root, 2)),
          append: false,
        },
        {
          apply: (root) =>
            dispatchVisitSubtree(root, (node) => {
              if (node === root) dispatchPush(root, 3);
            }),
          append: false,
        },
        { apply: (root) => dispatchPush(root, 4), append: true },
      ],
    );
  });
});
