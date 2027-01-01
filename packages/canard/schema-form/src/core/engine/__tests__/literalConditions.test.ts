import { describe, expect, it } from 'vitest';

import { dropLiteralConditions } from './fixtures/dropLiteralConditions';
import { observeShown } from './fixtures/observeShown';

/** A literal `active: true` is no condition: a schema with it is the schema without it. */
const literal = (piece: Record<string, unknown>) => ({
  ...piece,
  controls: { ...(piece.controls as object), active: true },
});
const number = { type: 'number' };

/** Where a number lies, with the first value of the form and an input that brings one more. */
const places = {
  'a property': (f: object) => ({ schema: { properties: { f } }, initial: {}, steps: [{ set: [['f'], 3] }] }),
  'a row': (items: object) => ({
    schema: { properties: { f: { type: 'array', items } } },
    initial: { f: [null] },
    steps: [{ push: ['f'] }],
  }),
  'a place of a tuple': (item: object) => ({
    schema: { properties: { f: { type: 'array', prefixItems: [item] } } },
    initial: { f: [null] },
    steps: [{ set: [['f'], [3]] }],
  }),
};
/** What a piece states beside the literal. */
const settings = {
  default: { default: 8 },
  'controls.default': { controls: { default: 8 } },
  title: { title: 'piece' },
  options: { options: { omitEmpty: true } },
  presentation: { presentation: { inputType: 'piece' } },
  type: { type: 'integer' },
};

describe.each(Object.entries(places))('%s', (_, place) => {
  const play = (field: object) => {
    const { schema, ...inputs } = place(field);
    const written = { type: 'object', ...schema };
    const observed = observeShown({ ...inputs, schema: written } as never);
    const without = observeShown({ ...inputs, schema: dropLiteralConditions(written) } as never);
    return { observed, without };
  };
  it.each(Object.entries(settings))('shows %s of a piece in `allOf`', (_, piece) => {
    const base = { ...number, title: 'base', controls: { default: 5 } };
    const { observed, without } = play({ ...base, allOf: [literal(piece)] });
    expect(observed).toHaveLength(2);
    expect(observed).toEqual(without);
  });
  it.each(['allOf', 'oneOf', 'anyOf'])('takes the type from a piece in `%s`', (keyword) => {
    const { observed, without } = play({ [keyword]: [literal(number)] });
    expect(observed).toHaveLength(2);
    expect(observed).toEqual(without);
  });
});
