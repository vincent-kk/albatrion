import { describe, expect, it } from 'vitest';

import {
  type FieldNode,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, applyInput, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;
const list = (items: object) => ({ type: 'array', items });
const object = (properties: object, ...allOf: object[]) => ({
  type: 'object',
  properties,
  ...(allOf.length > 0 && { allOf }),
});
const fragment = (active: string, properties: object) => ({
  controls: { active },
  properties,
});
/** `f` is a field of the row and `v` one of its fragment, both while `on` is 1. */
const row = object(
  { p: number, f: { ...number, controls: { active: '/on === 1' } } },
  fragment('/on === 1', { v: number }),
);
/** Row whose fragment reads the row itself. */
const reading = (active: string, name = 'v') =>
  object({}, fragment(active, { [name]: number }));
/** `d` is `arriving` while `on` is 1 and `former` while it is 2. */
const replacing = (arriving: object, former: object = number) =>
  object(
    { on: number },
    fragment('/on === 1', { d: arriving }),
    fragment('/on === 2', { d: former }),
  );
/** `d` keeps the declaration of the list while `on` is 2, beside `former`, so the two may have no type in common. */
const joining = (arriving: object, former: object) =>
  object(
    { on: number },
    fragment('/on !== 3', { d: arriving }),
    fragment('/on === 2', { d: former }),
  );
const value = { p: 5, f: 3, v: 4, x: 7 };
/** What the row shows when `v` was a key of it as the fragment took the name. */
const { v: _, ...withoutV } = value;

type Case = [
  title: string,
  schema: object,
  initial: object,
  written: unknown,
  result: unknown,
];

/** Every result is the answer of the Lean model. */
describe('a list written where the first form read none', () => {
  it.each<Case>([
    [
      'shows its rows a step late, so a fragment takes its name without the value',
      replacing(list(row)),
      { on: 2, d: 3 },
      [value],
      [withoutV],
    ],
    [
      'does so inside an object that takes the place of a number',
      replacing(object({ k: list(row) })),
      { on: 2, d: 3 },
      { k: [value] },
      { k: [withoutV] },
    ],
    [
      'does so in a row that was a number, though the outer list was there',
      replacing(list(list(row)), list(number)),
      { on: 2, d: [] },
      [[value]],
      [[withoutV]],
    ],
    [
      'does so in a row whose declarations had no type in common',
      joining(list(list(row)), list(number)),
      { on: 2 },
      [[value]],
      [[withoutV]],
    ],
    [
      'does so where a number showed and the list was hidden by its own condition',
      object(
        { on: number, g: number },
        fragment('/on === 1', {
          d: { ...list(row), controls: { active: '/g !== 0' } },
        }),
        fragment('/on === 2', { d: number }),
      ),
      { on: 2, d: 3 },
      [value],
      [withoutV],
    ],
    [
      'hides the value of a row from its conditions until the row shows',
      replacing(list(reading('./p === undefined', 'p'))),
      { on: 2, d: 3 },
      [{ p: 5, v: 4 }],
      [{ v: 4 }],
    ],
    [
      'hides it as well in a list an object brings',
      replacing(object({ k: list(reading('./p === undefined')) })),
      { on: 2, d: 3 },
      { k: [{ p: 5, v: 4 }] },
      { k: [{ p: 5 }] },
    ],
  ])('%s', (_title, schema, initial, d, result) => {
    const input: Input = { merge: { on: 1, d } };
    const { outputs } = replayInputs(schema as AuthoredSchema, initial, [
      input,
      input,
    ]);
    expect(outputs[1]).toEqual({ on: 1, d: result });
  });

  it('keeps the value when the same input finds the list in place', () => {
    const input: Input = { merge: { on: 1, d: [value] } };
    const { outputs } = replayInputs(
      replacing(list(row)) as AuthoredSchema,
      { on: 2, d: 3 },
      [input, input],
    );
    expect(outputs[2]).toEqual({ on: 1, d: [value] });
  });

  /** The row is there in the first step, and its conditions read nothing below it. */
  it.each<Case>([
    [
      'a field of a row',
      joining(
        list(object({ p: number }, fragment('./p === 5', { v: number }))),
        list(number),
      ),
      { on: 2 },
      [{ p: 5, v: 4 }],
      [{ p: 5 }],
    ],
    [
      'an undeclared key of a row',
      joining(list(reading('./p === 5')), list(number)),
      { on: 2 },
      [{ p: 5, v: 4 }],
      [{ p: 5 }],
    ],
  ])(
    'does not read %s whose declarations had no type in common',
    (_title, schema, initial, d, result) => {
      const { outputs } = replayInputs(schema as AuthoredSchema, initial, [
        { merge: { on: 1, d } },
      ]);
      expect(outputs[1]).toEqual({ on: 1, d: result });
    },
  );

  /** The form reports the conflict as it opens, and the input that ends it writes the value. */
  it.each<[string, object, unknown, unknown]>([
    ['shows the rows of a list a step late', list(row), [value], [withoutV]],
    [
      'does not read an undeclared key of an object',
      reading('./p === 5'),
      { p: 5, v: 4 },
      { p: 5 },
    ],
  ])('%s once a type conflict ends', (_title, arriving, d, result) => {
    const form = buildFieldNodeTree({
      jsonSchema: joining(arriving, number) as AuthoredSchema,
      defaultValue: { on: 2 },
    }) as FieldNode;
    expect(() => mountFieldNode(form)).toThrow('conflict');
    applyInput(form, { merge: { on: 1, d } });
    expect(form.outputValue).toEqual({ on: 1, d: result });
  });
});

/** Every result is the answer of the Lean model. */
describe('a list written where the first form can read one', () => {
  it.each<Case>([
    [
      'where nothing was declared',
      replacing(list(row)),
      { on: 3 },
      [value],
      [value],
    ],
    [
      'where a list of another kind of row was',
      replacing(list(row), { type: ['array', 'null'], items: number }),
      { on: 2, d: null },
      [value],
      [value],
    ],
    [
      'where a number was hidden by its own condition',
      replacing(list(row), {
        ...number,
        controls: { active: '/on === 3' },
      }),
      { on: 2, d: 3 },
      [value],
      [value],
    ],
  ])(
    'keeps the value of a fragment %s',
    (_title, schema, initial, d, result) => {
      const { outputs } = replayInputs(schema as AuthoredSchema, initial, [
        { merge: { on: 1, d } },
      ]);
      expect(outputs[1]).toEqual({ on: 1, d: result });
    },
  );

  it('keeps it in an object that takes the place of a number', () => {
    const { outputs } = replayInputs(
      replacing(row) as AuthoredSchema,
      { on: 2, d: 3 },
      [{ merge: { on: 1, d: value } }],
    );
    expect(outputs[1]).toEqual({ on: 1, d: value });
  });
});
