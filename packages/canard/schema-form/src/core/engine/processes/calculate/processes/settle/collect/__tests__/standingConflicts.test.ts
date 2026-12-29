import { describe, expect, it } from 'vitest';

import {
  type ArrayNode,
  type FieldNode,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';

import { applyAnswerStep } from '../../../../../../__tests__/fixtures/applyAnswerStep';
import {
  createAnswerSchema,
  readBoundaryAnswers,
} from '../../../../../../__tests__/fixtures/modelAnswers';
import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';

/** A type conflict is told when it arises. The same field in conflict before an input and after it is told nothing new. */

type Step = (root: FieldNode) => void;

/** List the addresses an error tells a conflict of, and `stopped` for an input that did not settle. */
const listTold = (error: unknown): string[] => {
  const { code, details } = error as {
    code: string;
    details: { path: string; errors?: readonly unknown[] };
  };
  if (code === FormErrorCode.MultipleErrors)
    return details.errors!.flatMap(listTold);
  if (code === FormErrorCode.BudgetExceeded) return ['stopped'];
  expect(code).toBe(FormErrorCode.SharedNodeConflict);
  return [details.path];
};

/** Open a form, give it inputs, and list what each of them tells, the load first. */
const tell = (
  jsonSchema: AuthoredSchema,
  defaultValue: unknown,
  steps: readonly Step[],
): string[][] => {
  const root = buildFieldNodeTree({
    jsonSchema,
    defaultValue,
  } as Parameters<typeof buildFieldNodeTree>[0]) as unknown as FieldNode;
  return [
    () => mountFieldNode(root),
    ...steps.map((step) => () => step(root)),
  ].map((run) => {
    try {
      run();
    } catch (error) {
      return listTold(error);
    }
    return [];
  });
};

const number = { type: 'number' };
const string = { type: 'string' };
const object = (properties: object, rest: object = {}) =>
  ({ type: 'object', properties, ...rest }) as AuthoredSchema;
const while1 = (name: string, properties: object) => ({
  controls: { active: `./${name} === 1` },
  properties,
});
const set =
  (address: string, value: unknown): Step =>
  (root) =>
    root.find(address)!.setValue(value);

/** `s` is a number while `a` is 1 and a text while `b` or `c` is; `t` is a number and a text while `d` is 1. */
const pieces = [
  while1('a', { s: number }),
  while1('b', { s: string }),
  while1('c', { s: string }),
  while1('d', { t: number }),
  while1('d', { t: string }),
];
const switches = { a: number, b: number, c: number, d: number, m: number };
/** While `stop` is 1, `u` appears and leaves without an end. */
const endless = {
  controls: { active: './stop === 1 && ./u !== 1' },
  properties: { u: { ...number, default: 1 } },
};
const form = object(
  { ...switches, stop: number },
  { allOf: [...pieces, endless] },
);
const conflict = { a: 1, b: 1, c: 0, d: 0 };

describe('a type conflict is told', () => {
  it.each<[string, unknown, Step[], string[][]]>([
    [
      'once from the load on, also when the field or another one is written',
      conflict,
      [set('/m', 1), set('/s', 5), set('/s', 'x'), set('/s', undefined)],
      [['/s'], [], [], [], []],
    ],
    [
      'once while pieces of the same type take turns',
      { ...conflict, b: 0 },
      [set('/b', 1), set('/c', 1), set('/b', 0), set('/c', 0)],
      [[], ['/s'], [], [], []],
    ],
    [
      'again when it was resolved and arises in a later input',
      conflict,
      [set('/b', 0), set('/b', 1), set('/a', 0), set('/a', 1)],
      [['/s'], [], ['/s'], [], ['/s']],
    ],
    [
      'again when the field left and came back',
      conflict,
      [
        (root) => root.setValue({ a: 0, b: 0 }),
        (root) => root.setValue(conflict),
      ],
      [['/s'], [], ['/s']],
    ],
    [
      'not again when one input changes the piece that brings it',
      conflict,
      [
        (root) => root.setValue({ ...conflict, b: 0, c: 1 }),
        (root) => root.setValue(conflict),
      ],
      [['/s'], [], []],
    ],
    [
      'again after a batch in which it was resolved, because each write settles',
      conflict,
      [
        (root) =>
          root.batch(() => {
            set('/b', 0)(root);
            set('/b', 1)(root);
          }),
        (root) =>
          root.batch(() => {
            set('/c', 1)(root);
            set('/b', 0)(root);
          }),
      ],
      [['/s'], ['/s'], []],
    ],
    [
      'for each field on its own',
      conflict,
      [
        set('/d', 1),
        set('/c', 1),
        set('/d', 0),
        (root) => root.setValue({ ...conflict, d: 1 }),
      ],
      [['/s'], ['/t'], [], [], ['/t']],
    ],
    [
      'for two fields that come into conflict together',
      { a: 1 },
      [(root) => root.setValue({ a: 1, b: 1, d: 1 })],
      [[], ['/s', '/t']],
    ],
    [
      'not again by a reset and by a whole value that keep it',
      conflict,
      [
        (root) => root.resetSubtree(),
        (root) => root.setValue({ ...conflict, m: 2 }),
      ],
      [['/s'], [], []],
    ],
    [
      'by the input that the form takes, not by one it gave up',
      { ...conflict, b: 0, stop: 0 },
      [
        (root) => root.setValue({ ...conflict, stop: 1 }),
        set('/b', 1),
        set('/stop', 1),
        set('/m', 3),
      ],
      [[], ['stopped'], ['/s'], ['stopped'], []],
    ],
  ])('%s', (_, initial, steps, told) => {
    expect(tell(form, initial, steps)).toEqual(told);
  });

  const rows = object({
    rows: { type: 'array', items: object(switches, { allOf: pieces }) },
  });
  const change =
    (run: (rows: ArrayNode) => void): Step =>
    (root) =>
      run(root.find('/rows') as ArrayNode);
  it.each<[string, unknown[], Step[], string[][]]>([
    [
      'once for a row that moves',
      [{ m: 1 }, conflict],
      [
        change((list) => list.remove(0)),
        change((list) => list.insert(0, { m: 2 })),
        set('/rows/1/m', 4),
      ],
      [['/rows/1/s'], [], [], []],
    ],
    [
      'anew for a row that takes the place of one that ended',
      [conflict],
      [change((list) => list.remove(0)), change((list) => list.push(conflict))],
      [['/rows/0/s'], [], ['/rows/0/s']],
    ],
    [
      'for the row that comes into conflict, not for the others',
      [conflict, { ...conflict, b: 0 }],
      [
        set('/rows/1/b', 1),
        set('/rows/0/c', 1),
        change((list) => list.push(conflict)),
      ],
      [['/rows/0/s'], ['/rows/1/s'], [], ['/rows/2/s']],
    ],
  ])('%s', (_, initial, steps, told) => {
    expect(tell(rows, { rows: initial }, steps)).toEqual(told);
  });

  /** The first piece that applies gives the node its type. */
  const typed = object(switches, {
    allOf: [
      while1('a', { s: { type: 'boolean' } }),
      while1('b', { s: number }),
      while1('c', { s: string }),
    ],
  });
  const all = { a: 1, b: 1, c: 1 };
  it.each<[string, Step[], string[][]]>([
    [
      'not again when the piece that gave the node its type leaves or comes back',
      [set('/a', 0), set('/a', 1), set('/b', 0), set('/a', 0), set('/b', 1)],
      [['/s'], [], [], [], [], ['/s']],
    ],
    [
      'not again when one input changes the type of the node',
      [
        (root) => root.setValue({ ...all, a: 0 }),
        (root) => root.resetSubtree(),
        (root) => root.setValue({ ...all, c: 0 }),
      ],
      [['/s'], [], [], []],
    ],
    [
      'again when the node had left and comes back with another type',
      [(root) => root.setValue({}), (root) => root.setValue({ ...all, a: 0 })],
      [['/s'], [], ['/s']],
    ],
  ])('%s', (_, steps, told) => {
    expect(tell(typed, all, steps)).toEqual(told);
  });

  it('once for the rows that a list written whole goes on with', () => {
    expect(
      tell(rows, { rows: [conflict] }, [
        change((list) => list.setValue([conflict])),
        (root) => root.setValue({ rows: [{ ...conflict, m: 1 }] }),
      ]),
    ).toEqual([['/rows/0/s'], [], []]);
  });

  const row = object(switches, { allOf: pieces });
  const refer = { $ref: '#/$defs/row' };
  const inList = (list: object) => ({
    ...object({ rows: { type: 'array', ...list } }),
    $defs: { row },
  });
  const quiet = { ...conflict, b: 0 };
  it.each<[string, object]>([
    ['written in both places', { prefixItems: [row], items: row }],
    ['by one reference', { prefixItems: [refer], items: refer }],
    ['between two places', { prefixItems: [refer, row], items: refer }],
    [
      'inside a list of the row',
      {
        prefixItems: [
          object({ rows: { type: 'array', items: refer }, m: number }),
        ],
        items: object({ m: number, rows: { type: 'array', items: row } }),
      },
    ],
  ])('once for a row that crosses the end of a tuple, %s', (name, list) => {
    const isInner = name.startsWith('inside');
    const wrap = (value: object) => (isInner ? { rows: [value] } : value);
    const at = (position: number) =>
      `/rows/${position}${isInner ? '/rows/0' : ''}/s`;
    expect(
      tell(
        inList(list) as AuthoredSchema,
        { rows: [quiet, conflict].map(wrap) },
        [
          change((rows) => rows.remove(0)),
          change((rows) => rows.insert(0, wrap(quiet))),
          // The row with the conflict stays behind the one that arrives with its own.
          change((rows) => rows.insert(0, wrap(conflict))),
          change((rows) => rows.remove(2)),
          change((rows) => rows.push(wrap(conflict))),
        ],
      ),
    ).toEqual([[at(1)], [], [], [at(0)], [], [at(2)]]);
  });

  const forms = readBoundaryAnswers().filter(({ name }) =>
    String(name).startsWith('shared-targets-review/standing-conflict/'),
  );
  const written = forms.filter(({ name }) =>
    String(name).includes('/written/'),
  );
  it('as often by references as by the same declarations written in place', () => {
    const play = ({ steps, initial, ...answer }: (typeof forms)[number]) =>
      tell(
        createAnswerSchema({ steps, initial, ...answer }) as AuthoredSchema,
        structuredClone(initial),
        steps.map(
          (step) => (root) => applyAnswerStep(root, structuredClone(step)),
        ),
      );
    expect(written).toHaveLength(7);
    for (const inPlace of written) {
      const name = String(inPlace.name).replace('/written/', '/');
      const byReference = forms.find((other) => other.name === name)!;
      const told = play(byReference);
      expect({ name, told: play(inPlace) }).toEqual({ name, told });
      expect(told.flat()).not.toEqual([]);
    }
  });
});
