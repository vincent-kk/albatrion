import { describe, expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, replayInputs } from './fixtures/replayInputs';
import { active, number, object } from './fixtures/schemaPieces';

/** A number that writes what it is told when it has a value. */
const writer = (writes: Readonly<Record<number, object>>) => ({
  ...number,
  controls: { inject: (value: unknown) => writes[value as number] },
});
const form = (properties: object, allOf: readonly object[] = []) =>
  object(properties, { allOf }) as AuthoredSchema;
const show = (schema: AuthoredSchema, initial: object, ...inputs: Input[]) =>
  replayInputs(schema, initial, inputs).outputs.at(-1);

/** Every value is the answer of the Lean model. */
describe('the names of a hidden object end with what an input writes there', () => {
  it('also where the default of the field takes the place', () => {
    const schema = form({
      a: number,
      p: {
        ...object({ x: number }),
        default: {},
        ...active('/a === 0'),
      },
    });
    expect(
      show(schema, { p: { x: 1 } }, { merge: { a: 0, p: 5 } }),
    ).toEqual({ a: 0 });
  });

  it('also where a text shows, and a handler makes an object later', () => {
    const schema = form({ a: number, u: writer({ 1: { '/p/x': undefined } }) }, [
      { properties: { p: { properties: { z: number }, ...active('/a === 1') } } },
      { properties: { p: { type: ['string', 'object'] } } },
    ]);
    expect(
      show(
        schema,
        { a: 0, p: { z: 9 } },
        { merge: { a: 1, p: 5 } },
        { set: ['/u', 1] },
      ),
    ).toEqual({ a: 1, u: 1 });
  });
});

/** Every value is the answer of the Lean model. */
describe('the names of an object that a handler gives', () => {
  it('go with it where the text of the row comes back', () => {
    const schema = form(
      {
        b: number,
        u: writer({
          1: { '/r': [{ p: { x: 2 } }], '/b': 1 },
          2: { '/r/0/p/x': undefined },
        }),
        r: {
          type: 'array',
          items: {
            type: 'object',
            allOf: [
              { properties: { p: { type: ['string', 'object'] } } },
              {
                properties: {
                  p: { properties: { x: number }, ...active('/b === 1') },
                },
              },
            ],
          },
        },
      },
    );
    expect(
      show(schema, { r: [{ p: 5 }] }, { set: ['/u', 1] }, { set: ['/u', 2] }),
    ).toEqual({ b: 1, u: 2, r: [{}] });
  });

  it('are new after the same handler made a list of the object there', () => {
    const schema = form(
      { a: number, u: writer({ 1: { '/p/0': 9, '/p': { x: 2 } } }) },
      [
        { ...active('/a === 1'), properties: { p: { type: 'array' } } },
        { properties: { p: { properties: { x: number } } } },
      ],
    );
    const { root } = replayInputs(schema, { a: 1, p: {} }, []);
    // The list that the first entry makes has no position yet.
    expect(() => root.find('/u')!.setValue(1)).toThrow('target missing');
    root.find('/a')!.setValue(0);
    expect(root.outputValue).toEqual({ a: 0, u: 1, p: { x: 2 } });
  });

  it('stay its own where no declaration offered them as the handler ran', () => {
    const schema = form(
      {
        a: number,
        b: number,
        u: writer({ 1: { '/p': [{ x: 2 }], '/a': 1, '/b': 1 } }),
        p: {
          type: 'array',
          items: {
            allOf: [
              { ...number, ...active('/a === 1') },
              { properties: { x: number }, ...active('/b === 1') },
            ],
          },
        },
      },
    );
    expect(
      show(schema, {}, { set: ['/u', 1] }, { set: ['/b', 0] }, { set: ['/a', 0] }),
    ).toEqual({ a: 0, b: 0, u: 1, p: [{ x: 2 }] });
  });
});
