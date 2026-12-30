import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';

const number = { type: 'number' };
const rows = { items: number };
const names = { properties: { e: number } };
const when = (active: string, k: object) => ({
  controls: { active },
  properties: { k },
});

type ListNode = FieldNode &
  Record<
    'push' | 'insert' | 'update' | 'remove' | 'clear',
    (...args: unknown[]) => unknown
  >;

/** Open a form whose two pieces give `k` rows and names, each under its own condition, and both apply. */
const open = (k?: unknown, pieces = [rows, names]) => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { a: number, b: number },
      allOf: [when('./a === 1', pieces[0]), when('./b === 1', pieces[1])],
    } as AuthoredSchema,
    defaultValue: { a: 1, b: 1, ...(k !== undefined && { k }) },
  }) as FieldNode;
  return { root, read: () => root.find('/k') as ListNode };
};

describe('a field with rows and names whose value chooses the node', () => {
  it.each([[[rows, names]], [[names, rows]]])(
    'has the children of what it holds, whichever is written first',
    (pieces) => {
      const { root, read } = open([7], pieces);
      expect(root.find('/k/0')?.value).toBe(7);
      expect(root.find('/k/e')).toBeNull();
      read().setValue({ e: 9 } as never);
      expect(root.find('/k/e')?.value).toBe(9);
      expect(root.find('/k/0')).toBeNull();
      root.find('/k/e')!.setValue(4 as never);
      expect(root.outputValue).toEqual({ a: 1, b: 1, k: { e: 4 } });
      read().setValue([1, 2] as never);
      expect(root.find('/k/1')?.value).toBe(2);
    },
  );

  it('keeps what was written to a child when the piece of the other kind leaves', () => {
    const { root } = open({ e: 7 });
    root.find('/k/e')!.setValue(9 as never);
    root.find('/a')!.setValue(0 as never);
    expect(root.outputValue).toEqual({ a: 0, b: 1, k: { e: 9 } });
  });

  it.each<[string, unknown]>([
    ['nothing', undefined],
    ['names', { e: 7 }],
    ['null', null],
  ])('takes the first row while it holds %s', (_, k) => {
    const { root, read } = open(k);
    read().push(5);
    expect(root.outputValue).toEqual({ a: 1, b: 1, k: [5] });
    expect(root.find('/k/0')?.value).toBe(5);
    read().push(6);
    expect(root.find('/k/1')?.value).toBe(6);
  });

  it('takes only new rows after the names had replaced a list', () => {
    const { root, read } = open([7, 8]);
    read().setValue({ e: 1 } as never);
    read().insert(0, 5);
    expect(root.outputValue).toEqual({ a: 1, b: 1, k: [5] });
  });

  it.each<[string, (node: ListNode) => unknown]>([
    ['update', (node) => node.update(0, 5)],
    ['remove', (node) => node.remove(0)],
    ['clear', (node) => node.clear()],
  ])('leaves the names as they are on %s, which needs a row', (_, act) => {
    const { root, read } = open({ e: 7 });
    act(read());
    expect(root.outputValue).toEqual({ a: 1, b: 1, k: { e: 7 } });
    expect(root.find('/k/e')?.value).toBe(7);
  });

  it('returns to the loaded kind on a reset', () => {
    const { root, read } = open([7]);
    read().setValue({ e: 9 } as never);
    root.resetSubtree();
    expect(root.find('/k/0')?.value).toBe(7);
    expect(root.isDivergent).toBe(false);
  });

  // The turned value has a new node, as after a turned condition.
  it('takes nothing through the node it had before the value turned', () => {
    const { root, read } = open([7]);
    const former = read();
    former.setValue({ e: 9 } as never);
    expect(read()).not.toBe(former);
    former.setValue([3] as never);
    expect(root.outputValue).toEqual({ a: 1, b: 1, k: { e: 9 } });
  });
});
