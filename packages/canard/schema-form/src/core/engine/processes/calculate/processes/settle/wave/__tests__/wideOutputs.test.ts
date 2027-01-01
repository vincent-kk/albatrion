import { beforeEach, expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import {
  type FieldNode,
  SetValueOption,
  isArrayNode,
} from '@/schema-form/core/surface';

import type * as placing from '../../../../structures/state/utils/readings/placeChild';
import type * as comparing from '../../../../structures/state/utils/values/isSameOutput';

/** How many children were placed in the output of the container around them, at the waves and at the commit. */
const placed = vi.hoisted(() => ({ count: 0 }));
/** The objects whose names were compared one by one. */
const walked = vi.hoisted(() => [] as unknown[]);
vi.mock('../../../../structures/state/utils/values/isSameOutput', async (load) => {
  const { isSameOutput } = await load<typeof comparing>();
  return {
    isSameOutput: (kept: unknown, next: unknown) => {
      if (kept !== next && typeof kept === 'object' && typeof next === 'object')
        walked.push(next);
      return isSameOutput(kept, next);
    },
  };
});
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

const number = { type: 'number' } as const;
const formula = (derived: string) => ({ ...number, controls: { derived } });
const keyed = (width: number, value: (index: number) => unknown) =>
  Object.fromEntries(
    Array.from({ length: width }, (_, index) => ['f' + index, value(index)]),
  );
const mount = (properties: object, defaultValue: object): FieldNode =>
  nodeFromJSONSchema({
    jsonSchema: { type: 'object', properties },
    defaultValue,
  } as Parameters<typeof nodeFromJSONSchema>[0]) as unknown as FieldNode;
const WIDTHS = [4, 32];
const LAST = (width: number) => width - 1;

beforeEach(() => {
  placed.count = 0;
  walked.length = 0;
});

it.each<[string, (width: number) => FieldNode, (root: FieldNode, width: number) => void, number]>([
  [
    'a number in an object a formula reads',
    (width) =>
      mount(
        {
          box: { type: 'object', properties: keyed(width, () => number) },
          names: formula('Object.keys(/box || {}).length'),
        },
        { box: keyed(width, (index) => index) },
      ),
    (root, width) => root.find('/box/f' + LAST(width))?.setValue(77),
    // The number and the object around it, in the wave and at the commit.
    3,
  ],
  [
    'a number in a row of a list a formula reads',
    (width) =>
      mount(
        {
          rows: {
            type: 'array',
            items: { type: 'object', properties: { a: number } },
          },
          length: formula('((/rows) || []).length'),
        },
        { rows: Array.from({ length: width }, (_, a) => ({ a })) },
      ),
    (root, width) => root.find('/rows/' + LAST(width) + '/a')?.setValue(77),
    // The number and its row in the wave, and the list around them as well at the commit.
    5,
  ],
  [
    'a number three formulas of the object follow one after another',
    (width) =>
      mount(
        {
          box: {
            type: 'object',
            properties: {
              ...keyed(width, () => number),
              one: formula('../f0 + 1'),
              two: formula('../one + 1'),
              three: formula('../two + 1'),
            },
          },
          names: formula('Object.keys(/box || {}).length'),
        },
        { box: { ...keyed(width, () => 0), one: 1, two: 2, three: 3 } },
      ),
    (root) => root.find('/box/f0')?.setValue(77),
    // One number in each of four waves, then the four and the object around them at the commit.
    9,
  ],
])('places as many children for %s, however wide it is', (_, open, act, expected) => {
  const counts = WIDTHS.map((width) => {
    const root = open(width);
    placed.count = 0;
    act(root, width);
    return placed.count;
  });
  expect(counts).toEqual(WIDTHS.map(() => expected));
});

it('builds a container in full for its first reader and keeps it by its changes from then on', () => {
  const [short, long] = WIDTHS.map((width) => {
    const root = mount(
      {
        box: { type: 'object', properties: keyed(width, () => number) },
        readers: {
          type: 'array',
          items: {
            type: 'object',
            properties: { names: formula('Object.keys(/box || {}).length') },
          },
        },
      },
      { box: keyed(width, (index) => index), readers: [] },
    );
    const readers = root.find('/readers');
    if (!readers || !isArrayNode(readers)) throw new Error('Expected an array');
    root.setValue({ box: { f1: 5 } }, SetValueOption.Merge);
    void readers.push({});
    expect(root.find('/readers/0/names')?.value).toBe(width);
    placed.count = 0;
    root.find('/box/f0')?.setValue(undefined);
    expect(root.find('/readers/0/names')?.value).toBe(width - 1);
    return placed.count;
  });
  expect(long).toBe(short);
});

/** Rules and consumers have an output each, but only where a rule or a handler reads the container. */
it('makes an object once that no rule and no handler reads', () => {
  const width = 8;
  const box = { type: 'object', properties: keyed(width, () => number) };
  mount(
    { box, a: number, d: formula('../a + 1') },
    { box: keyed(width, (index) => index), a: 1 },
  );
  // Its names, then the object, the number and the formula in the form, which nothing reads either.
  expect(placed.count).toBe(width + 3);
});

it('walks no name of an object that changes in every wave below one a formula reads', () => {
  const root = mount(
    {
      outer: {
        type: 'object',
        properties: {
          box: {
            type: 'object',
            properties: {
              x: number,
              one: formula('../x + 1'),
              two: formula('../one + 1'),
            },
          },
        },
      },
      names: formula('Object.keys(/outer || {}).length'),
    },
    { outer: { box: { x: 0, one: 1, two: 2 } } },
  );
  walked.length = 0;
  root.find('/outer/box/x')?.setValue(5);
  expect(root.find('/outer')?.outputValue).toEqual({
    box: { x: 5, one: 6, two: 7 },
  });
  expect(walked).toEqual([]);
});
