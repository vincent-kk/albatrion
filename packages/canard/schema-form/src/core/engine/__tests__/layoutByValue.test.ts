import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { type FieldNode, SetValueOption } from '@/schema-form/core/surface';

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
    (...parameters: unknown[]) => unknown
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

  it.each([[[rows, names]], [[names, rows]]])(
    'has a node for each where neither declaration has a condition',
    (pieces) => {
      const root = nodeFromJSONSchema({
        jsonSchema: {
          type: 'object',
          properties: { k: { allOf: pieces } },
        } as AuthoredSchema,
        defaultValue: { k: { e: 1 } },
      }) as FieldNode;
      root.find('/k/e')!.setValue(2 as never);
      expect(root.outputValue).toEqual({ k: { e: 2 } });
      root.find('/k')!.setValue([7] as never);
      expect(root.find('/k/0')?.value).toBe(7);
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

  it('takes every array method while it shows a list, also where the names are written first', () => {
    const act = (method: (node: ListNode) => unknown) => {
      const { root, read } = open([7, 8], [names, rows]);
      method(read());
      return (root.outputValue as { k?: unknown }).k;
    };
    expect(act((node) => node.push(5))).toEqual([7, 8, 5]);
    expect(act((node) => node.insert(0, 5))).toEqual([5, 7, 8]);
    expect(act((node) => node.update(0, 5))).toEqual([5, 8]);
    expect(act((node) => node.remove(0))).toEqual([8]);
    expect(act((node) => node.clear())).toBeUndefined();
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

describe('a field with rows and names whose conditions stand on the field itself', () => {
  const on = (active: string, k: object) => ({
    properties: { k: { ...k, controls: { active } } },
  });
  const load = (pieces: object[], value: object) =>
    nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: { a: number, b: number },
        allOf: pieces,
      } as AuthoredSchema,
      defaultValue: value,
    }) as FieldNode;
  const both = [on('/a === 1', rows), on('/b === 1', names)];

  it.each<[string, unknown]>([
    ['names', { e: 7 }],
    ['rows', [7]],
  ])('shows the loaded %s', (_, k) => {
    expect(load(both, { a: 1, b: 1, k }).outputValue).toEqual({
      a: 1,
      b: 1,
      k,
    });
  });

  it.each<[string, unknown]>([
    ['names', { e: 9 }],
    ['rows', [8]],
  ])('shows the %s that the input writes as it shows the field', (_, k) => {
    for (const kept of [{ e: 7 }, [7], undefined]) {
      const root = load(both, { a: 0, b: 1, ...(kept && { k: kept }) });
      expect(root.outputValue).toEqual({ a: 0, b: 1 });
      root.setValue({ a: 1, b: 1, k } as never, SetValueOption.Merge);
      expect(root.outputValue).toEqual({ a: 1, b: 1, k });
    }
  });

  it('goes on with what it kept when the input writes the other kind and the field stays hidden', () => {
    const root = load(both, { a: 0, b: 1, k: { e: 7 } });
    root.setValue({ k: [8] } as never, SetValueOption.Merge);
    root.find('/a')!.setValue(1 as never);
    expect(root.outputValue).toEqual({ a: 1, b: 1, k: { e: 7 } });
  });

  it('chooses for a declaration without a condition as well', () => {
    const root = load([{ properties: { k: rows } }, on('/b === 1', names)], {
      a: 1,
      b: 0,
    });
    root.setValue({ b: 1, k: { e: 21 } } as never, SetValueOption.Merge);
    expect(root.outputValue).toEqual({ a: 1, b: 1, k: { e: 21 } });
  });
});

describe('a value that reaches a field with rows and names by a write above it', () => {
  const row = {
    type: 'object',
    properties: { b: number },
    allOf: [
      { properties: { k: names } },
      { controls: { active: './b === 1' }, properties: { k: rows } },
    ],
  };
  const load = (value: object) =>
    nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: { list: { type: 'array', items: row }, o: row },
      } as AuthoredSchema,
      defaultValue: value,
    }) as FieldNode;

  it.each<[string, unknown]>([
    ['a list', [7]],
    ['names', { e: 7 }],
  ])('chooses the node of %s in a row that was there', (_, k) => {
    for (const mode of [
      SetValueOption.Merge,
      SetValueOption.Overwrite,
    ] as const) {
      const root = load({ list: [{ b: 1 }] });
      root.setValue({ list: [{ b: 1, k }] } as never, mode);
      expect(root.outputValue).toEqual({ list: [{ b: 1, k }] });
      expect(
        root.find(Array.isArray(k) ? '/list/0/k/0' : '/list/0/k/e')?.value,
      ).toBe(7);
    }
  });

  it.each<[string, unknown, unknown]>([
    ['a list', [7], { e: 9 }],
    ['names', { e: 7 }, [9]],
  ])('chooses the node of the loaded %s on a reset', (_, k, written) => {
    const root = load({ list: [{ b: 1, k }], o: { b: 1, k } });
    root.setValue(
      { list: [{ b: 1, k: written }], o: { k: written } } as never,
      SetValueOption.Merge,
    );
    expect(root.outputValue).toEqual({
      list: [{ b: 1, k: written }],
      o: { b: 1, k: written },
    });
    root.find('/o')!.resetSubtree();
    root.find('/list')!.resetSubtree();
    expect(root.outputValue).toEqual({ list: [{ b: 1, k }], o: { b: 1, k } });
  });

  it.each(['', '/k'])(
    'shows the loaded rows after a number on a reset of "%s"',
    (at) => {
      const root = nodeFromJSONSchema({
        jsonSchema: {
          type: 'object',
          properties: { a: number },
          allOf: [
            {
              properties: { k: { ...names, controls: { active: '/a === 1' } } },
            },
            { properties: { k: rows } },
          ],
        } as AuthoredSchema,
        defaultValue: { a: 1, k: [7] },
      }) as FieldNode;
      root.find('/k')!.setValue(5 as never);
      root.find(at)!.resetSubtree();
      expect(root.outputValue).toEqual({ a: 1, k: [7] });
      expect(root.find('/k/0')?.value).toBe(7);
    },
  );
});

describe('a list written again as the declaration of its rows begins', () => {
  const load = (k: unknown) =>
    nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: { a: number },
        allOf: [{ properties: { k: names } }, when('/a === 1', rows)],
      } as AuthoredSchema,
      defaultValue: { a: 0, k },
    }) as FieldNode;

  it.each<[string, SetValueOption]>([
    ['merged', SetValueOption.Merge],
    ['written whole', SetValueOption.Overwrite],
  ])('gives its rows their values when it is %s', (_, mode) => {
    const root = load([7]);
    root.setValue({ a: 1, k: [7] } as never, mode);
    expect(root.outputValue).toEqual({ a: 1, k: [7] });
    expect(root.find('/k/0')?.value).toBe(7);
  });

  it('gives them the values of a list whose rows only have their keys in another order', () => {
    const object = { properties: { e: number, z: number } };
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: { a: number },
        allOf: [
          { properties: { k: names } },
          when('/a === 1', { items: object }),
        ],
      } as AuthoredSchema,
      defaultValue: { a: 0, k: [{ e: 7, z: 8 }] },
    }) as FieldNode;
    root.setValue({ a: 1, k: [{ z: 8, e: 7 }] } as never, SetValueOption.Merge);
    expect(root.outputValue).toEqual({ a: 1, k: [{ e: 7, z: 8 }] });
    expect(root.find('/k/0/z')?.value).toBe(8);
  });

  it('leaves them empty when only the condition turns, because the list had them itself', () => {
    const root = load([7]);
    root.find('/a')!.setValue(1 as never);
    expect(root.outputValue).toEqual({ a: 1, k: [undefined] });
  });
});
