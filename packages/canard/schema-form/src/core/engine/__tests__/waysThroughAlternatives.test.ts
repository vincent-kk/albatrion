import { describe, expect, it } from 'vitest';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import {
  type ArrayNode,
  type FieldNode,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';
import { SchemaFormError } from '@/schema-form/errors';

import { openForm } from './fixtures/listShown';
import { spellShown, writeOut } from './fixtures/writeOut';

type Schema = Record<string, unknown>;
type Step = readonly [path: string, value: unknown];

const number = { type: 'number' };
const refer = (name: string) => ({ $ref: `#/$defs/${name}` });
const when = (active: string, piece: Schema): Schema => ({ ...piece, controls: { active } });
/** A piece of the root that states the field `p`. */
const field = (p: Schema, active?: string): Schema => ({
  properties: { p },
  ...(active && { controls: { active } }),
});
const G = refer('G');
const ofNull = { anyOf: [{ type: 'null', allOf: [G] }] };
const open = { oneOf: [G] };

/** Run something that a type conflict stops, and tell the place that the conflict names; a copy of a definition is named as it is. */
const readConflict = (run: () => void): string | undefined => {
  try {
    run();
  } catch (error) {
    if (!(error instanceof SchemaFormError)) throw error;
    return String(error.details.schemaPath).replace(/__\d+/g, '');
  }
  return undefined;
};

/** Open a form and tell after the load and after each step what `p` is, holds and shows, and where a conflict is told. */
const observe = (form: Schema, value: Schema, steps: readonly Step[]) => {
  const root = buildFieldNodeTree({
    jsonSchema: { type: 'object', ...form } as never,
    defaultValue: structuredClone(value) as never,
    validator: createTestValidator(),
  }) as unknown as FieldNode;
  const observeAfter = (run: () => void) => {
    const conflict = readConflict(run);
    const p = root.find('/p');
    return {
      conflict,
      type: p?.type,
      strategy: p?.strategy,
      value: p?.value,
      shown: p && spellShown(p.jsonSchema as Schema),
    };
  };
  return [
    observeAfter(() => mountFieldNode(root)),
    ...steps.map(([path, next]) =>
      observeAfter(() => root.find(path)!.setValue(next as never)),
    ),
  ];
};

/**
 * One definition by a way through an open alternative and by another one. What holds the definition is of other kinds than the
 * candidate of the field, or narrows only the alternative, so the answer belongs to the way and not to the definition.
 */
const FORMS: Record<string, readonly [form: Schema, value: Schema, steps?: readonly Step[]]> = {
  'a default beside a closed branch of null': [
    {
      allOf: [field(ofNull, '/a === 1'), field(open, '/b === 1')],
      $defs: { G: { properties: { y: { ...number, default: 2 } } } },
    },
    { b: 1 },
  ],
  'the kind and the report of a conflict': [
    {
      allOf: [field({ allOf: [ofNull] }, '/a === 1'), field({ allOf: [open] }, '/b === 1')],
      $defs: { G: { allOf: [when('/c === 1', number)] } },
    },
    { a: 1, b: 1, c: 1 },
  ],
  'a field that comes while a branch of null is open': [
    {
      properties: { a: number, c: number },
      allOf: [field(ofNull, '/a === 1'), field(open, '/b === 1')],
      $defs: { G: { allOf: [when('/c === 1', { properties: {} })] } },
    },
    {},
    [['/a', 1], ['/c', 1]],
  ],
  'the strategy of a definition that is chosen and not chosen at once': [
    {
      allOf: [field(open), field({ oneOf: [when('/b === 1', G)] })],
      $defs: { G: { type: 'object', allOf: [when('/c === 1', { type: 'null' })] } },
    },
    { b: 1, c: 1 },
  ],
  'a type inside the open alternative while the way outside is closed': [
    {
      properties: { c: number, p: { oneOf: [when('/c === 0', G)], anyOf: [G] } },
      $defs: { G: { type: 'object', properties: { x: number }, allOf: [when('/c === 1', number)] } },
    },
    { c: 0 },
    [['/c', 1], ['/c', 0]],
  ],
  'the clauses of a chain of references': [
    {
      allOf: [
        field({ allOf: [refer('H')] }, '/a === 1'),
        field({ allOf: [{ ...G, properties: {} }] }, '/b === 1'),
      ],
      $defs: { G: { allOf: [when('/c === 1', number)] }, H: G },
    },
    { a: 1, b: 1 },
  ],
};

it.each(Object.entries(FORMS))('is told as by a definition of its own for each way: %s', (_, [form, value, steps = []]) => {
  expect(observe(form, value, steps)).toEqual(observe(writeOut(form), value, steps));
});

it('opens a definition that holds itself beside a branch of null and a condition that leads out of it', () => {
  const form = {
    properties: { r: G },
    $defs: {
      G: { properties: { next: refer('H') } },
      H: {
        allOf: [
          field({ anyOf: [{ type: 'null' }] }),
          field(refer('H')),
          field({ oneOf: [when('/u === 1', G)] }),
        ],
      },
    },
  };
  expect(() => openForm({ type: 'object', ...form }, {})).not.toThrow();
});

it('is null in a field that a definition narrows by the open way alone, and by a closed one beside a number', () => {
  const form = {
    allOf: [
      field({ allOf: [when('/a === 1', { ...G, properties: { x: number } })] }),
      field({ allOf: [open] }),
    ],
    $defs: { G: { properties: { x: { allOf: [when('/c === 1', { type: 'null' })] } } } },
  };
  for (const schema of [form, writeOut(form)])
    expect(openForm({ type: 'object', ...schema }, {}).find('/p/x')).toMatchObject({
      type: 'null',
      isNullable: true,
    });
});

it('shows a written null as nullable in every spelling, also where null is all that is left', () => {
  const piece = when('/c === 1', { type: 'null', properties: {} });
  const chosen = { oneOf: [when('/b === 1', G)] };
  const form = {
    properties: { c: number },
    allOf: [field(open), field(chosen)],
    $defs: { G: { allOf: [piece] } },
  };
  for (const schema of [form, writeOut(form), { ...form, allOf: [field(open)] }]) {
    const root = openForm({ type: 'object', ...schema }, {});
    root.find('/c')!.setValue(1 as never);
    expect(root.find('/p')!.jsonSchema).toMatchObject({ type: 'null', nullable: true });
  }
});

it('shows the type in one spelling while the types of a field have nothing in common', () => {
  const piece = { properties: {}, allOf: [when('/c !== 1', number)] };
  const chosen = { oneOf: [when('/u === 1', G)] };
  const one = { allOf: [field({ anyOf: [{ type: 'null' }] }), field(chosen)], $defs: { G: piece } };
  const two = { allOf: [field(ofNull), field(chosen)], $defs: { G: piece } };
  for (const schema of [one, two, writeOut(two)]) {
    const root = buildFieldNodeTree({
      jsonSchema: { type: 'object', ...schema } as never,
      defaultValue: { u: 1 } as never,
      validator: createTestValidator(),
    }) as unknown as FieldNode;
    expect(readConflict(() => mountFieldNode(root))).toBeDefined();
    const { type, jsonSchema } = root.find('/p')!;
    expect([type, (jsonSchema as Schema).type]).toEqual(['number', 'number']);
  }
});

it('shows in the rows that a list can take what the pushed row has of a definition below a branch of null and another branch', () => {
  const items = (p: Schema, active: string) => field({ type: 'array', items: p }, active);
  const form = {
    allOf: [items(ofNull, '/a === 1'), items(open, '/b === 1')],
    $defs: { G: { properties: { x: { ...number, default: 3 } } } },
  };
  for (const schema of [form, writeOut(form)])
    for (const [a, properties] of [
      [0, { x: { type: 'number', default: 3 } }],
      // The branch of null applies and leaves the row without a field.
      [1, undefined],
    ] as const) {
      const list = openForm({ type: 'object', ...schema }, { a, b: 1, p: [] }).find('/p') as ArrayNode;
      const { items: shown } = list.jsonSchema as { items: Schema };
      list.push();
      expect(shown).toEqual(list.find('./0')!.jsonSchema);
      expect(shown.properties).toEqual(properties);
    }
});

describe('a definition of null alone that comes whenever the field shows', () => {
  const ofNull = { type: 'null', properties: { x: { ...number, default: 4 } } };
  const brought = { allOf: [G] };
  const shownWhile = (name: string) => ({ ...brought, controls: { active: `/${name} === 1` } });
  const list = (items: Schema) => ({ type: 'array', items });
  const loaded = { x: 2, y: 3 };
  it('keeps it in a row to which conditions around the list lead as well', () => {
    const p = [loaded];
    const pieces = ['./t === 1', './t !== 1'].map((active) =>
      when(active, { allOf: [field(list(G))] }),
    );
    const form = { allOf: [...pieces, field(list(shownWhile('a')))], $defs: { G: ofNull } };
    for (const schema of [form, writeOut(form)]) {
      const root = openForm({ type: 'object', ...schema }, { a: 1, t: 1, p });
      expect(root.find('/p/0')!.source).toEqual(loaded);
      expect(root.inactiveValues).toEqual([]);
    }
  });

  it.each<[string, Schema, Schema, unknown, string]>([
    ['a field', shownWhile('a'), shownWhile('b'), loaded, '/p'],
    ['a row', list(shownWhile('a')), list(shownWhile('b')), [loaded], '/p/0'],
  ])('keeps what was loaded as it is, by one way as by two: %s', (_, first, second, p, path) => {
    const form = (allOf: readonly Schema[]) => ({ allOf, $defs: { G: ofNull } });
    const two = form([field(first), field(second)]);
    for (const schema of [form([field(first)]), two, writeOut(two)]) {
      const root = openForm({ type: 'object', ...schema }, { a: 1, b: 1, p });
      expect(root.find(path)!.source).toEqual(loaded);
      expect(root.inactiveValues).toEqual([]);
    }
  });
});

describe('rows of a definition with a condition, by two ways', () => {
  const list = { allOf: [when('/c === 1', { type: 'array', items: number })] };
  const value = { c: 1, t: 1, b: 1, p: [2, 4] };
  it.each<[string, readonly Schema[]]>([
    ['one below a condition of the root, one below a condition of the field', [field(G, './t === 1'), field({ oneOf: [G], controls: { active: '/b === 1' } })]],
    ['both below conditions of the field, told from it', [field(when('../t === 1', G)), field({ oneOf: [G], controls: { active: '../b === 1' } })]],
  ])('open and take what was loaded: %s', (_, allOf) => {
    const form = { properties: { c: number, t: number, b: number }, allOf, $defs: { G: list } };
    for (const schema of [form, writeOut(form)]) {
      const root = openForm({ type: 'object', ...schema }, value);
      expect(root.find('/p')?.value).toEqual([2, 4]);
      expect(root.find('/p')?.children).toHaveLength(2);
    }
  });
});
