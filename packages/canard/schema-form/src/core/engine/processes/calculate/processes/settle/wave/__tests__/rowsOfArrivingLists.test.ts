import { describe, expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { replayInputs } from './fixtures/replayInputs';
import { active, list, number, object } from './fixtures/schemaPieces';

/** Every value is the answer of the Lean model. */
describe('the rows of a list that shows with the value it is given', () => {
  it('show what the input gave where one condition turns their type in the same step', () => {
    const schema = object(
      { a: number },
      {
        allOf: [
          { properties: { p: { ...list(number), ...active('/a === 1') } } },
          { properties: { p: { items: { properties: { y: number } } } } },
        ],
      },
    ) as AuthoredSchema;
    const { outputs } = replayInputs(schema, { a: 0 }, [
      { merge: { p: [1, 2], a: 1 } },
      { set: ['/a', 0] },
      { set: ['/a', 1] },
    ]);
    expect(outputs.slice(1)).toEqual([
      { a: 1, p: [1, 2] },
      { a: 0 },
      { a: 1, p: [1, 2] },
    ]);
  });

  it('keep the object that returns where a handler gave a list', () => {
    const schema = object({
      a: {
        ...number,
        controls: {
          inject: (value: unknown) =>
            value === 1 ? { '/a': 0, '/p': [[]] } : undefined,
        },
      },
      p: {
        items: {
          allOf: [
            { type: 'array', ...active('/a === 1') },
            { type: ['string', 'object'], properties: { x: number } },
          ],
        },
      },
    }) as AuthoredSchema;
    const { outputs } = replayInputs(schema, { p: [{ x: 1 }] }, [
      { set: ['/a', 1] },
    ]);
    expect(outputs.at(-1)).toEqual({ a: 0, p: [{ x: 1 }] });
  });

  it('stay with the field of a declaration whose type hides the list as it comes', () => {
    const schema = object(
      { h: number },
      {
        allOf: [
          {
            properties: {
              p: { allOf: [{ type: 'string', items: number, ...active('/h === 1') }] },
            },
          },
        ],
      },
    ) as AuthoredSchema;
    const { outputs } = replayInputs(schema, { h: 0, p: [1, 2] }, [
      { overwrite: { h: 1, p: [3] } },
      { set: ['/h', 0] },
    ]);
    expect(outputs.slice(1)).toEqual([{ h: 1 }, { h: 0, p: [undefined] }]);
  });

  it('leave a name of a handler to the field that had it as the wave started', () => {
    const open = {
      ...number,
      controls: {
        inject: (value: unknown) =>
          value === 1 ? { '/p': [{ x: 1 }], '/a': 1, '/b': 1 } : undefined,
      },
    };
    const schema = object(
      { a: number, b: number, open },
      {
        allOf: [
          {
            properties: {
              p: { ...list({ type: 'object' }), ...active('/b === 1') },
            },
          },
          {
            ...active('/a === 0'),
            properties: { p: { items: { properties: { x: number } } } },
          },
        ],
      },
    ) as AuthoredSchema;
    const { outputs } = replayInputs(schema, { a: 0, b: 0 }, [
      { set: ['/open', 1] },
      { set: ['/a', 0] },
    ]);
    expect(outputs.slice(1)).toEqual([
      { a: 1, b: 1, open: 1, p: [{}] },
      { a: 0, b: 1, open: 1, p: [{ x: 1 }] },
    ]);
  });

  it.each([
    ['[[9]]', [[9]], [[9]]],
    ['a list of the same length with more in its row', [[9, 8]], [[9]]],
    ['a row that is no list', [9], [[undefined]]],
    ['a row without a value', [[]], [[undefined]]],
  ])('have what a later wave gives the field anew before the list shows: %s', (_, again, expected) => {
    const writer = (writes: object) => ({
      ...number,
      controls: {
        inject: (value: unknown) => (value === 1 ? writes : undefined),
      },
    });
    const schema = object({
      a: number,
      u: writer({ '/a': 1, '/v': 1, '/p': [[5]] }),
      v: writer({ '/p': again }),
      p: {
        ...active('/a === 1'),
        allOf: [{ properties: { x: number } }, { items: list(number) }],
      },
    }) as AuthoredSchema;
    const { outputs } = replayInputs(schema, { a: 0 }, [{ set: ['/u', 1] }]);
    // The row that appears keeps its length, as its own value says, and what lies in it has what the new list gave.
    expect((outputs.at(-1) as { p: unknown }).p).toEqual(expected);
  });

  it.each([
    ['a handler outside the field', { v: 1 }, number],
    [
      'the handler of a name that showed for a wave',
      {},
      { ...number, controls: { inject: () => ({ '/p/0': 9 }) } },
    ],
  ])('keep what a row that is off was given where %s writes to it', (_by, more, x) => {
    const writer = (writes: object) => ({
      ...number,
      controls: {
        inject: (value: unknown) => (value === 1 ? writes : undefined),
      },
    });
    const opening = Object.fromEntries(
      Object.entries(more).map(([name, value]) => ['/' + name, value]),
    );
    const show = (gate: object) => {
      const rows = { items: { ...number, ...active('/b === 1') }, ...gate };
      const p = { ...active('/a === 1'), allOf: [{ properties: { x } }, rows] };
      const schema = object({
        a: number,
        b: number,
        u: writer({ '/a': 1, ...opening, '/p': [5] }),
        v: writer({ '/p/0': 9 }),
        p,
      }) as AuthoredSchema;
      const { outputs } = replayInputs(schema, { a: 0, b: 0 }, [
        { set: ['/u', 1] },
        { set: ['/b', 1] },
      ]);
      return outputs.slice(1).map((output) => (output as { p: unknown }).p);
    };
    // The row had the 5 as the handler gave it, for its declaration was in effect.
    expect(show({})).toEqual([[undefined], [5]]);
    // The list had it, for the piece brings the row in the same step, and the row takes nothing from the list.
    expect(show(active('/a === 1'))).toEqual([[5], [undefined]]);
  });
});
