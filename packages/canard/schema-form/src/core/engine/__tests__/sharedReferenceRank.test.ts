import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { type FieldNode, isObjectNode } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';

const NUMBER = { type: 'number' };

/** Refer to a definition. */
const refer = (name: string) => ({ $ref: '#/$defs/' + name });

/** Declare the object `o` by a definition. */
const holdObject = (name: string) => ({
  type: 'object',
  properties: { o: refer(name) },
});

/** Two uses of the definitions `X` and `Y` for one object: in `one` the later fragment `Y` wins, in `two` the place `X`. */
const USES: Record<string, object> = {
  one: { type: 'object', allOf: [holdObject('X'), holdObject('Y')] },
  two: { type: 'object', allOf: [{ ...refer('T'), ...holdObject('X') }] },
};

/** Open a form with the uses in the order named; `s` of `X` has the first setting and that of `Y` the second. */
function open(
  names: readonly string[],
  [first, second]: readonly object[],
  value: object = {},
) {
  return nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      $defs: {
        X: { type: 'object', properties: { x: NUMBER, s: first } },
        Y: { type: 'object', properties: { y: NUMBER, s: second } },
        T: holdObject('Y'),
      },
      properties: {
        w: NUMBER,
        v: NUMBER,
        ...Object.fromEntries(names.map((name) => [name, USES[name]])),
      },
    } as unknown as AuthoredSchema,
    defaultValue: {
      w: 0,
      v: 0,
      ...Object.fromEntries(names.map((name) => [name, { o: value }])),
    } as never,
  }) as FieldNode;
}

/** The settings by kind, with what a use shows of the winner. */
const SETTINGS: Record<
  string,
  {
    readonly pair: readonly object[];
    readonly value?: object;
    readonly read: (root: FieldNode, name: string) => unknown;
    /** What a use shows when `X` wins and when `Y` does. */
    readonly shown: readonly unknown[];
  }
> = {
  default: {
    pair: [
      { ...NUMBER, default: 1 },
      { ...NUMBER, default: 2 },
    ],
    read: (root, name) => root.find(`/${name}/o/s`)!.value,
    shown: [1, 2],
  },
  derived: {
    pair: [
      { ...NUMBER, controls: { derived: '1' } },
      { ...NUMBER, controls: { derived: '2' } },
    ],
    read: (root, name) => root.find(`/${name}/o/s`)!.value,
    shown: [1, 2],
  },
  // The winner's list tells which change brings back the result of the formula after a value written by hand.
  watch: {
    pair: [
      { ...NUMBER, controls: { derived: '1', watch: ['/w'] } },
      { ...NUMBER, controls: { derived: '2', watch: ['/v'] } },
    ],
    read: (root, name) => {
      const field = root.find(`/${name}/o/s`)!;
      const watched = root.find('/w')!;
      field.setValue(40 as never);
      watched.setValue(((watched.value as unknown as number) + 1) as never);
      return field.value;
    },
    shown: [1, 40],
  },
  omitEmpty: {
    pair: [
      { type: 'string', options: { omitEmpty: false } },
      { type: 'string', options: { omitEmpty: true } },
    ],
    value: { s: '', x: 0, y: 0 },
    read: (root, name) =>
      's' in (root.find(`/${name}/o`)!.outputValue as object),
    shown: [true, false],
  },
  presentation: {
    pair: [
      { ...NUMBER, presentation: { hint: 1 } },
      { ...NUMBER, presentation: { hint: 2 } },
    ],
    read: (root, name) => {
      const { jsonSchema } = root.find(`/${name}/o/s`)!;
      return typeof jsonSchema === 'object' && jsonSchema.presentation;
    },
    shown: [{ hint: 1 }, { hint: 2 }],
  },
};

const ORDERS = [['one'], ['two'], ['one', 'two'], ['two', 'one']];

it.each(
  Object.keys(SETTINGS).flatMap((kind) =>
    ORDERS.map((names) => ({ kind, names })),
  ),
)(
  'selects $kind for each use of shared definitions by its own references: $names',
  ({ kind, names }) => {
    const { pair, value, read, shown } = SETTINGS[kind];
    const root = open(names, pair, value);
    const [ofX, ofY] = shown;
    for (const name of names)
      expect(read(root, name), name).toEqual(name === 'one' ? ofY : ofX);
  },
);

it.each(ORDERS.map((names) => [names]))(
  'asks the handler that wins in each use by its own references: %s',
  (names) => {
    const calls: string[] = [];
    const record = (side: string) => ({
      ...NUMBER,
      controls: {
        inject: (_: unknown, { dataPath }: { dataPath: string }) =>
          void calls.push(`${dataPath} ${side}`),
      },
    });
    open(names, [record('X'), record('Y')], { s: 1 });
    expect(calls.sort()).toEqual(
      names.map((name) => `/${name}/o/s ${name === 'one' ? 'Y' : 'X'}`).sort(),
    );
  },
);

it.each(ORDERS.map((names) => [names]))(
  'lists the fields of each use in the order of its own references: %s',
  (names) => {
    const root = open(names, [NUMBER, NUMBER]);
    for (const name of names) {
      const node = root.find(`/${name}/o`)!;
      if (!isObjectNode(node)) throw new Error(name + ' has no object');
      expect(node.children!.map((child) => child.name).join('')).toBe(
        name === 'one' ? 'xsy' : 'ysx',
      );
    }
  },
);

it.each([[['first', 'last']], [['last', 'first']]])(
  'gives a position its own winner between a tuple and the rest of another list: %s',
  (names) => {
    const tuple = { prefixItems: [NUMBER, refer('A')] };
    const rest = { items: refer('B') };
    const lists: Record<string, object> = {
      first: { type: 'array', allOf: [tuple, rest] },
      last: { type: 'array', allOf: [rest, tuple] },
    };
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        $defs: { A: { ...NUMBER, default: 1 }, B: { ...NUMBER, default: 2 } },
        properties: Object.fromEntries(
          names.map((name) => [name, lists[name]]),
        ),
      } as AuthoredSchema,
      defaultValue: { first: [0, undefined], last: [0, undefined] } as never,
    });
    expect(
      ['/first/1', '/last/1'].map((path) => root.find(path)!.value),
    ).toEqual([2, 1]);
  },
);

it.each([[['strict']], [['tied']], [['strict', 'tied']], [['tied', 'strict']]])(
  'tells an order of two definitions from a tie that hops decide: %s',
  (names) => {
    const hold = (name: string, others: object = {}) => ({
      allOf: [{ properties: { ...others, o: refer(name) } }],
    });
    // In both uses `X` goes before `Y`. Only where their ranks tie does the fragment of `X` go after the field of `Y`.
    const uses: Record<string, object> = {
      strict: {
        type: 'object',
        allOf: [...hold('X').allOf, ...hold('Y').allOf],
      },
      tied: { ...refer('T'), ...hold('Y', { pad: NUMBER }) },
    };
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        $defs: {
          X: {
            type: 'object',
            properties: { x: NUMBER },
            allOf: [{ properties: { s: { ...NUMBER, default: 1 } } }],
          },
          Y: {
            type: 'object',
            properties: { y: NUMBER, s: { ...NUMBER, default: 2 } },
          },
          T: { type: 'object', ...hold('X') },
        },
        properties: Object.fromEntries(names.map((name) => [name, uses[name]])),
      } as AuthoredSchema,
      defaultValue: Object.fromEntries(
        names.map((name) => [name, { o: {} }]),
      ) as never,
    }) as FieldNode;
    for (const name of names)
      expect(root.find(`/${name}/o/s`)!.value, name).toBe(
        name === 'strict' ? 2 : 1,
      );
  },
);

/** Declare `o` by a definition without a type of its own. */
const hold = (name: string) => ({ properties: { o: refer(name) } });

/** Twelve ways to one object `o` of the same two definitions, whose references stand at different places. */
const WAYS: Record<string, object> = {
  fragmentsXY: { type: 'object', allOf: [hold('X'), hold('Y')] },
  fragmentsYX: { type: 'object', allOf: [hold('Y'), hold('X')] },
  targetsXY: { type: 'object', allOf: [refer('TX'), refer('TY')] },
  fragmentXOnY: { type: 'object', allOf: [{ ...refer('TY'), ...hold('X') }] },
  fragmentYOnX: { type: 'object', allOf: [{ ...refer('TX'), ...hold('Y') }] },
  xOnY: { ...refer('TY'), ...hold('X') },
  yOnX: { ...refer('TX'), ...hold('Y') },
  ownThenFragment: { type: 'object', ...hold('X'), allOf: [hold('Y')] },
  fragmentOnFragment: { ...refer('FY'), allOf: [hold('X')] },
  placeOnFragment: { ...refer('FY'), ...hold('X') },
  middle: refer('MX'),
  fragmentOnTarget: { ...refer('TX'), allOf: [hold('Y')] },
};

/** Open the ways named and read of each the order of its fields and the default that wins. */
function readWays(names: readonly string[]): Record<string, unknown> {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      $defs: {
        X: {
          type: 'object',
          properties: { x: NUMBER, s: { ...NUMBER, default: 1 } },
        },
        Y: {
          type: 'object',
          properties: { y: NUMBER, s: { ...NUMBER, default: 2 } },
        },
        TX: { type: 'object', ...hold('X') },
        TY: { type: 'object', ...hold('Y') },
        FY: { type: 'object', allOf: [hold('Y')] },
        MX: { type: 'object', ...hold('X'), allOf: [refer('TY')] },
      },
      properties: Object.fromEntries(names.map((name) => [name, WAYS[name]])),
    } as AuthoredSchema,
    defaultValue: Object.fromEntries(
      names.map((name) => [name, { o: {} }]),
    ) as never,
  }) as FieldNode;
  return Object.fromEntries(
    names.map((name) => {
      const node = root.find(`/${name}/o`)!;
      const fields =
        isObjectNode(node) &&
        node.children!.map((child) => child.name).join('');
      return [name, [fields, root.find(`/${name}/o/s`)!.value]];
    }),
  );
}

it('reads each way to an object the same alone and after any other way', () => {
  const names = Object.keys(WAYS);
  const alone = Object.assign({}, ...names.map((name) => readWays([name])));
  expect(alone).toMatchObject({ fragmentsXY: ['xsy', 2], xOnY: ['ysx', 1] });
  for (const first of names)
    for (const second of names)
      if (first !== second)
        expect(readWays([first, second])).toEqual({
          [first]: alone[first],
          [second]: alone[second],
        });
});
