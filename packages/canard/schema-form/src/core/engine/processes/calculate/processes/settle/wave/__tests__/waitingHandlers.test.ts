import { beforeEach, describe, expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import {
  type FieldNode,
  SetValueOption,
  isArrayNode,
} from '@/schema-form/core/surface';

import type * as placing from '../../../../structures/state/utils/readings/placeChild';
import type * as exposing from '../../utils/outputs/exposeOutput';
import type * as noting from '../../utils/outputs/noteUnseen';

/** How many children were placed in the output of the container around them, for the handlers and at the commit. */
const placed = vi.hoisted(() => ({ count: 0 }));
vi.mock(
  '../../../../structures/state/utils/readings/placeChild',
  async (load) => {
    const { placeChild } = await load<typeof placing>();
    return {
      placeChild: (...call: Parameters<typeof placeChild>) => {
        placed.count++;
        return placeChild(...call);
      },
    };
  },
);
/** The containers for which rules or handlers got a new object, by kind. */
const renewed = vi.hoisted(() => [] as unknown[]);
vi.mock('../../utils/outputs/exposeOutput', async (load) => {
  const { exposeOutput } = await load<typeof exposing>();
  return {
    exposeOutput: (...call: Parameters<typeof exposeOutput>) => {
      const [state, id, column] = call;
      if (column === 'solvedTwin') renewed.push(state.parent[id] < 0 ? 'root' : id);
      return exposeOutput(...call);
    },
  };
});
/** How many changes were noted for the handlers. */
const noted = vi.hoisted(() => ({ count: 0 }));
vi.mock('../../utils/outputs/noteUnseen', async (load) => {
  const { noteUnseen } = await load<typeof noting>();
  return {
    noteUnseen: (...call: Parameters<typeof noteUnseen>) => {
      noted.count++;
      return noteUnseen(...call);
    },
  };
});

const number = { type: 'number' } as const;
const nullable = { type: ['number', 'null'] } as const;
const formula = (derived: string) => ({ ...number, controls: { derived } });
const trims = { omitTrailingEmpty: true } as const;
const keyed = (width: number, value: (index: number) => unknown) =>
  Object.fromEntries(
    Array.from({ length: width }, (_, index) => ['f' + index, value(index)]),
  );
/** What the formula of a form saw, as text. */
const seen = vi.fn((value: unknown) => JSON.stringify(value).length);
const mount = (properties: object, defaultValue: object): FieldNode =>
  nodeFromJSONSchema({
    jsonSchema: { type: 'object', properties },
    defaultValue,
    context: { seen },
  } as Parameters<typeof nodeFromJSONSchema>[0]) as unknown as FieldNode;
const readKey = (value: unknown, key: string | number): any =>
  Reflect.get(Object(value), key);
const WIDTHS = [4, 32];

beforeEach(() => {
  placed.count = 0;
  renewed.length = 0;
});

describe('a handler that waits', () => {
  /** Nothing the handler waits for changes, so no wave assembles an output for it. The input leaves it one at its end. */
  it('has the object assembled once while formulas follow one after another', () => {
    const counts = WIDTHS.map((width) => {
      const inject = vi.fn();
      const root = mount(
        {
          ...keyed(width, () => number),
          one: formula('../f0 + 1'),
          two: formula('../one + 1'),
          three: formula('../two + 1'),
          rows: { type: 'array', items: number, options: trims, controls: { inject } },
        },
        { ...keyed(width, () => 0), one: 1, two: 2, three: 3, rows: [1] },
      );
      inject.mockClear();
      placed.count = 0;
      renewed.length = 0;
      root.find('/f0')?.setValue(77);
      expect(readKey(root.outputValue, 'three')).toBe(80);
      expect(renewed).toEqual(['root']);
      expect(inject).not.toHaveBeenCalled();
      return placed.count;
    });
    // Four numbers in the handlers' object and in the published one.
    expect(counts).toEqual([8, 8]);
  });

  it('has a list whose end can show it another row assembled once, with what lies around it', () => {
    const counts = WIDTHS.map((width) => {
      const inject = vi.fn();
      const root = mount(
        {
          box: {
            type: 'object',
            properties: {
              ...keyed(width, () => number),
              rows: {
                type: 'array',
                options: trims,
                items: {
                  type: 'object',
                  properties: { a: number, b: { ...number, controls: { inject } } },
                },
              },
            },
          },
        },
        { box: { ...keyed(width, () => 0), rows: [{ a: 1, b: 1 }] } },
      );
      inject.mockClear();
      placed.count = 0;
      root.find('/box/rows/0/a')?.setValue(5);
      expect(inject).not.toHaveBeenCalled();
      return placed.count;
    });
    // The number, the row, the list and the object around it, for the handlers and for consumers.
    expect(counts).toEqual([8, 8]);
  });
});

it('has nothing noted for it in a recursive form without handlers', () => {
  const properties = { v: number, below: { type: 'array', items: { $ref: '#' } } };
  const counts = [number, { ...number, controls: { inject: () => undefined } }].map((v) => {
    const root = mount({ ...properties, v }, { v: 1, below: [{ v: 1 }] });
    noted.count = 0;
    root.find('/below/0/v')?.setValue(2);
    return noted.count;
  });
  expect(counts).toEqual([0, 1]);
});

describe('an output that needs no repair for a handler', () => {
  /** The number in the list or object changes, and the handler of the root runs. */
  const countFor = (box: object, value: object, beside: object = {}) => {
    const root = mount(
      { box, y: { ...number, controls: { inject: () => undefined } }, ...beside },
      { box: value, y: 0 },
    );
    placed.count = 0;
    root.setValue({ box: { x: 5 }, y: 1 }, SetValueOption.Merge);
    return placed.count;
  };
  const box = { type: 'object', properties: { x: number } };

  it('is the one a formula reads, which the wave has repaired', () => {
    const alone = countFor(box, { x: 1 });
    const read = countFor(box, { x: 1 }, { length: formula('@.seen(/box)') });
    // Either the wave or the handler has the number placed, never both.
    expect(read).toBe(alone);
  });

  it('is a list a formula reads, where a list in it gets a row it does not show', () => {
    const inject = vi.fn();
    const root = mount(
      {
        rows: {
          type: 'array',
          options: trims,
          items: {
            type: 'object',
            properties: {
              a: number,
              list: { type: 'array', options: trims, items: nullable, controls: { inject } },
            },
          },
        },
        length: formula('@.seen(/rows)'),
      },
      { rows: [{ a: 1, list: [] }] },
    );
    const before = root.outputValue;
    seen.mockClear();
    inject.mockClear();
    const list = root.find('/rows/0/list');
    if (!list || !isArrayNode(list)) throw new Error('Expected an array');
    void list.push(null);
    expect(list.value).toEqual([null]);
    expect(root.outputValue).toBe(before);
    expect(seen).not.toHaveBeenCalled();
    expect(inject).not.toHaveBeenCalled();
  });

  it('is a list that shows its end or has no handler on a row itself, while none has something to compare', () => {
    const inject = () => undefined;
    const counts = [
      { options: {}, w: { ...number, controls: { inject } } },
      { options: trims, w: number },
      { options: trims, w: { ...number, controls: { inject } } },
    ].map(({ options, w }) => {
      const root = mount(
        {
          x: number,
          rows: {
            type: 'array',
            options,
            items: { type: 'object', properties: { d: formula('/x + 1'), e: formula('../d + 1'), w } },
          },
          other: { type: 'array', options: trims, items: { ...number, controls: { inject } } },
        },
        { x: 1, rows: [{ d: 2, e: 3, w: 1 }], other: [1] },
      );
      placed.count = 0;
      root.find('/x')?.setValue(5);
      return placed.count;
    });
    // Each list has its row placed at the end alone. A row that the end hides is empty, so a handler inside it, as in the
    // last list, has nothing new to see, and no wave looks where that list ends.
    expect(counts).toEqual([10, 10, 10]);
  });
});

describe('a container that handlers and a formula look at', () => {
  /**
   * The list changes in the first wave and its handlers wait for its end; the numbers beside it follow in the next ones.
   * The formula reads the object around all of them.
   */
  it('shows the formula the list of the wave before', () => {
    const inject = vi.fn();
    const root = mount(
      {
        x: number,
        box: {
          type: 'object',
          properties: {
            rows: {
              type: 'array',
              options: trims,
              items: { type: 'object', properties: { v: formula('/x'), w: { ...nullable, controls: { inject } } } },
            },
            one: formula('/x + 1'),
            two: formula('../one + 1'),
          },
        },
        length: formula('@.seen(/box)'),
      },
      { x: 1, box: { rows: [{ v: 1, w: 1 }], one: 2, two: 3 } },
    );
    seen.mockClear();
    inject.mockClear();
    root.find('/x')?.setValue(5);
    expect(seen.mock.calls).toEqual([
      [{ rows: [{ v: 5, w: 1 }], one: 6, two: 3 }],
      [{ rows: [{ v: 5, w: 1 }], one: 6, two: 7 }],
    ]);
    expect(inject).not.toHaveBeenCalled();
  });

  it('shows both what it holds while the formula comes, leaves and comes back', () => {
    const observed: unknown[] = [];
    const root = mount(
      {
        box: {
          type: 'object',
          properties: {
            k: number,
            rows: { type: 'array', options: trims, items: nullable },
          },
          controls: { inject: (value: unknown) => void observed.push(value) },
        },
        readers: {
          type: 'array',
          items: { type: 'object', properties: { length: formula('@.seen(/box)') } },
        },
      },
      { box: { k: 1, rows: [1, null] }, readers: [] },
    );
    const readers = root.find('/readers');
    if (!readers || !isArrayNode(readers)) throw new Error('Expected an array');
    observed.length = 0;
    seen.mockClear();
    root.find('/box/rows/1')?.setValue(2);
    void readers.push({});
    root.find('/box/k')?.setValue(3);
    void readers.remove(0);
    root.find('/box/rows/0')?.setValue(4);
    void readers.push({});
    root.setValue(
      { box: { k: 5, rows: [6, null] }, readers: [{}] },
      SetValueOption.Merge,
    );
    expect(observed).toEqual([
      { k: 1, rows: [1, 2] },
      { k: 3, rows: [1, 2] },
      { k: 3, rows: [4, 2] },
      { k: 5, rows: [6] },
    ]);
    expect(seen.mock.calls.map(([value]) => value)).toEqual([
      { k: 1, rows: [1, 2] },
      { k: 3, rows: [1, 2] },
      { k: 3, rows: [4, 2] },
      { k: 5, rows: [6] },
    ]);
  });

  it('is repaired by the two in turn within one input', () => {
    const observed: unknown[] = [];
    const root = mount(
      {
        x: number,
        box: {
          type: 'object',
          properties: {
            one: formula('/x + 1'),
            two: formula('../one + 1'),
            inner: { type: 'object', properties: { k: number, three: formula('../../two + 1') } },
          },
          controls: { inject: (value: unknown) => void observed.push(value) },
        },
        readers: {
          type: 'array',
          items: { type: 'object', properties: { length: formula('@.seen(/box/inner)') } },
        },
      },
      { x: 0, box: { one: 1, two: 2, inner: { k: 0, three: 3 } }, readers: [] },
    );
    observed.length = 0;
    seen.mockClear();
    // The formula reads the inner object from this input on, the handler the one around it.
    root.setValue({ x: 1, readers: [{}] }, SetValueOption.Merge);
    root.setValue({ x: 2, readers: [] }, SetValueOption.Merge);
    root.find('/box/inner/k')?.setValue(9);
    expect(observed).toEqual([
      { one: 2, two: 2, inner: { k: 0, three: 3 } },
      { one: 2, two: 3, inner: { k: 0, three: 3 } },
      { one: 2, two: 3, inner: { k: 0, three: 4 } },
      { one: 3, two: 3, inner: { k: 0, three: 4 } },
      { one: 3, two: 4, inner: { k: 0, three: 4 } },
      { one: 3, two: 4, inner: { k: 0, three: 5 } },
      { one: 3, two: 4, inner: { k: 9, three: 5 } },
    ]);
    expect(seen.mock.calls.map(([value]) => value)).toEqual([
      { k: 0, three: 3 },
      { k: 0, three: 4 },
    ]);
  });
});

it('calls the handler of a row that a later one brings back, whatever a consumer wrote behind the end', () => {
  const observed: unknown[] = [];
  const root = mount(
    {
      rows: {
        type: 'array',
        options: trims,
        items: { ...nullable, controls: { inject: (value: unknown) => void observed.push(value) } },
      },
    },
    { rows: [1, null, null] },
  );
  Reflect.set(Object(root.find('/rows')?.value), 2, 5);
  observed.length = 0;
  root.find('/rows/2')?.setValue(5);
  expect(root.find('/rows')?.outputValue).toEqual([1, null, 5]);
  expect(observed).toEqual([null, 5]);
});

it('calls the handler of a row that a later one shows and hides again within one input', () => {
  const observed: unknown[] = [];
  const write = (value: unknown) => ({
    controls: {
      inject: (seen: unknown) => (seen === 1 ? { '/rows/2': value } : undefined),
    },
  });
  const inject = (value: unknown, { dataPath }: { dataPath: string }) =>
    void (dataPath === '/rows/1' && observed.push(value));
  const root = mount(
    {
      x: { ...number, ...write(5) },
      one: formula('/x * 1'),
      two: { ...number, controls: { derived: '/one * 1', ...write(null).controls } },
      rows: { type: 'array', options: trims, items: { ...nullable, controls: { inject } } },
    },
    { x: 0, one: 0, two: 0, rows: [1, null, null] },
  );
  observed.length = 0;
  root.find('/x')?.setValue(1);
  expect(root.find('/rows')?.outputValue).toEqual([1]);
  expect(observed).toEqual([null, undefined]);
});

it('tells a row that a later one hides after an input that did not settle', () => {
  const observed: unknown[] = [];
  const events: number[] = [];
  const inject = (value: unknown, { dataPath }: { dataPath: string }) =>
    void (dataPath === '/rows/1' && observed.push(value));
  const root = mount(
    {
      on: number,
      a: formula('/on * (../a + 1)'),
      rows: { type: 'array', options: trims, items: { ...nullable, controls: { inject } } },
    },
    { on: 0, a: 0, rows: [1, null, 5] },
  );
  expect(() =>
    root.setValue({ on: 1, rows: [2, 3, 4] }, SetValueOption.Merge),
  ).toThrow();
  root.find('/rows/1')?.subscribe(({ type }) => void events.push(type));
  observed.length = 0;
  root.find('/rows/2')?.setValue(null);
  expect(root.find('/rows')?.outputValue).toEqual([1]);
  expect(observed).toEqual([undefined]);
  expect(events).toHaveLength(1);
});

/** The row shows for one wave. The handler in it has no value before, then or after, and the row itself has none to ask. */
it('assembles the form once while the end of a list moves in two waves and nobody waits', () => {
  const inject = vi.fn();
  const flash = '/one === 2 && /two !== 2 ? "x" : ""';
  const root = mount(
    {
      x: number,
      one: formula('/x * 1'),
      two: formula('/one * 1'),
      rows: {
        type: 'array',
        options: trims,
        items: {
          type: 'object',
          properties: {
            text: { type: 'string', controls: { derived: flash } },
            asked: { ...number, controls: { inject } },
          },
        },
      },
    },
    { x: 1, one: 1, two: 1, rows: [{ text: '' }] },
  );
  inject.mockClear();
  renewed.length = 0;
  root.find('/x')?.setValue(2);
  expect(root.outputValue).toEqual({ x: 2, one: 2, two: 2 });
  expect(renewed.filter((id) => id === 'root')).toHaveLength(1);
  expect(inject).not.toHaveBeenCalled();
});

it('hides an empty end from the handlers of a form that is a list', () => {
  const observed: unknown[] = [];
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'array',
      options: trims,
      items: { ...nullable, controls: { inject: (value: unknown) => void observed.push(value) } },
    },
    defaultValue: [1, 2],
  } as Parameters<typeof nodeFromJSONSchema>[0]);
  observed.length = 0;
  root.find('/1')?.setValue(null);
  expect(root.outputValue).toEqual([1]);
  expect(observed).toEqual([undefined]);
});

it('gives a handler the form of its wave, also when it reads it in a later input', () => {
  const sites: any[] = [];
  const root = mount(
    {
      box: { type: 'object', properties: { a: number, b: number } },
      y: { ...number, controls: { inject: (_: unknown, site: unknown) => void sites.push(site) } },
    },
    { box: { a: 1, b: 1 }, y: 0 },
  );
  sites.length = 0;
  root.setValue({ box: { a: 2 }, y: 1 }, SetValueOption.Merge);
  root.find('/box/a')?.setValue(3);
  root.find('/box')?.setValue({ a: 4 });
  expect(sites).toHaveLength(1);
  expect(sites[0].rootValue).toEqual({ box: { a: 2, b: 1 }, y: 1 });
  expect(sites[0].parentValue).toEqual({ box: { a: 2, b: 1 }, y: 1 });
});
