import { describe, expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;
const fragment = (active: string, properties: object) => ({
  controls: { active },
  properties,
});
const text = fragment('/on === 2', { c: { type: 'string' } });
const holding = (c: object) =>
  fragment('/on === 1', {
    c: { type: 'object', properties: { p: number }, ...c },
  });
const form = (...allOf: object[]) =>
  ({ type: 'object', properties: { on: number }, allOf }) as AuthoredSchema;

/** The address `c` is a text or an object. */
describe('loaded data at an address of two types', () => {
  const offered = holding({ allOf: [fragment('./p === 6', { q: number })] });

  it.each([
    ['the text first', form(text, offered)],
    ['the object first', form(offered, text)],
  ])('gives a fragment its value with %s', (_title, schema) => {
    const input = { on: 1, c: { p: 6, q: 3, x: 1 } };
    const { root, outputs } = replayInputs(schema, input, []);
    expect(outputs).toEqual([input]);
    root.find('/c')!.resetSubtree();
    expect(root.outputValue).toEqual(input);
  });

  it('is divided again by a reset after the text held it whole', () => {
    const gated = { ...number, controls: { active: '../p === 6' } };
    const c = { p: 5, q: 3, x: 1 };
    const { root } = replayInputs(
      form(text, holding({ properties: { p: number, q: gated } })),
      { on: 2, c },
      [{ set: ['/on', 1] }],
    );
    root.find('/c')!.resetSubtree();
    expect(root.outputValue).toEqual({ on: 1, c: { p: 5, x: 1 } });
    expect(c).toEqual({ p: 5, q: 3, x: 1 });
  });
});

/** `c` is loaded before its fragment applies, so it opens without a value and the condition in it does not hold. */
it.each([
  ['a field', { p: number }, './p === 6', { p: 6 }],
  [
    'a field of an object',
    { s: { type: 'object', properties: { p: number } } },
    './s/p === 6',
    { s: { p: 6 } },
  ],
])(
  'reads the condition of a fragment again when a reset loads %s it reads',
  (_title, properties, active, read) => {
    const v = { ...number, default: 9 };
    const c = { properties, allOf: [fragment(active, { v })] };
    const { root, outputs } = replayInputs(
      form(holding(c)),
      { on: 2, c: { ...read, v: 4 } },
      [{ set: ['/on', 1] }],
    );
    expect(outputs[1]).toEqual({ on: 1 });
    root.find('/c')!.resetSubtree();
    expect(root.outputValue).toEqual({ on: 1, c: { ...read, v: 4 } });
  },
);

it('leaves an object of the caller usable at an address that declares its keys', () => {
  const shared = { q: 3 };
  const gated = { ...number, controls: { active: '/on === 1' } };
  const schema = {
    type: 'object',
    properties: {
      on: number,
      plain: { type: 'object', properties: {} },
      declared: { type: 'object', properties: { q: gated } },
    },
  } as AuthoredSchema;
  const { root } = replayInputs(schema, { on: 0, declared: shared }, [
    { set: ['/plain', shared] },
  ]);
  root.find('/declared')!.resetSubtree();
  expect(root.outputValue).toEqual({ on: 0, plain: { q: 3 } });
});

it('reports no conflict of declarations in an object that stays hidden', () => {
  const c = {
    type: 'object',
    properties: { k: { type: 'string' } },
    allOf: [fragment('/on === 2', { k: number })],
    controls: { active: '/on === 1' },
  };
  const schema = { type: 'object', properties: { on: number, c } };
  const { root, outputs } = replayInputs(
    schema as AuthoredSchema,
    { on: 0, c: { k: 'x' } },
    [],
  );
  expect(outputs).toEqual([{ on: 0 }]);
  expect(root.find('/c')).toBeNull();
});
