import { expect, it } from 'vitest';

import { playForm } from './fixtures/playForm';

const number = { type: 'number' };
const isOn = { active: '/s === 1' };

/** A container whose kind follows from its keywords, with the node facts it has while no piece of another type applies. */
const INFERRED = [
  {
    field: { properties: { a: number } },
    value: { a: 1 },
    facts: { type: 'object', strategy: 'branch', schemaType: 'object' },
  },
  {
    field: { items: number },
    value: [1],
    facts: { type: 'array', strategy: 'branch', schemaType: 'array' },
  },
];

/** Play one field at `/f` and read its node facts after the load and every step. */
const playField = (
  properties: Record<string, unknown>,
  rest: Record<string, unknown>,
  initial: Record<string, unknown>,
  steps: Record<string, unknown>[],
  path = '/f',
) => {
  const facts: unknown[] = [];
  const result = playForm(
    {
      name: 'inferred kind',
      schema: { type: 'object', properties: { s: number, ...properties }, ...rest },
      initial,
      steps,
    },
    undefined,
    (root) => {
      const { type, strategy, schemaType, isNullable, value } = root.find(path)!;
      facts.push({ type, strategy, schemaType, isNullable, value });
    },
  );
  if (typeof result === 'string') throw new Error(result);
  return facts;
};

it.each(
  INFERRED.flatMap((inferred) =>
    ['string', 'boolean'].map((type) => ({ ...inferred, type })),
  ),
)(
  'has the input of a $type piece without a value while it applies, and the $facts.type node of $field again after it',
  ({ field, value, facts, type }) => {
    const f = { ...field, allOf: [{ type, controls: isOn }] };
    const off = { ...facts, isNullable: true, value };
    const on = {
      type,
      strategy: 'terminal',
      schemaType: type,
      isNullable: false,
      value: undefined,
    };
    expect(
      playField({ f }, {}, { s: 0, f: value }, [{ set: ['s', 1] }, { set: ['s', 0] }]),
    ).toEqual([off, on, off]);
    expect(playField({ f }, {}, { s: 1, f: value }, [{ set: ['s', 0] }])).toEqual([on, off]);
  },
);

it('has the input of the piece in a row, a referenced field and two declarations of one name', () => {
  const field = { properties: { a: number } };
  const pieces = [{ type: 'string', controls: isOn }];
  const on = {
    type: 'string',
    strategy: 'terminal',
    schemaType: 'string',
    isNullable: false,
    value: undefined,
  };
  const steps = [{ set: ['s', 1] }];
  const initial = { s: 0, f: { a: 1 } };
  const last = (facts: unknown[]) => facts[facts.length - 1];
  expect(
    last(
      playField(
        { f: { type: 'array', items: { ...field, allOf: pieces } } },
        {},
        { s: 0, f: [{ a: 1 }] },
        steps,
        '/f/0',
      ),
    ),
  ).toEqual(on);
  expect(
    last(
      playField(
        { f: { $ref: '#/$defs/D' } },
        { $defs: { D: { ...field, allOf: pieces } } },
        initial,
        steps,
      ),
    ),
  ).toEqual(on);
  expect(
    last(
      playField(
        { f: { $ref: '#/$defs/D', allOf: pieces } },
        { $defs: { D: field } },
        initial,
        steps,
      ),
    ),
  ).toEqual(on);
  expect(
    last(
      playField(
        { f: field },
        { allOf: [{ properties: { f: { type: 'string' } }, controls: { active: './s === 1' } }] },
        initial,
        steps,
      ),
    ),
  ).toEqual(on);
});

it('keeps the schema type of an inferred number while an integer piece applies', () => {
  const f = { enum: [1, 2], allOf: [{ type: 'integer', controls: isOn }] };
  const facts = { type: 'number', strategy: 'terminal', schemaType: 'number', value: 1 };
  expect(playField({ f }, {}, { s: 0, f: 1 }, [{ set: ['s', 1] }])).toEqual([
    { ...facts, isNullable: true },
    { ...facts, isNullable: false },
  ]);
});
