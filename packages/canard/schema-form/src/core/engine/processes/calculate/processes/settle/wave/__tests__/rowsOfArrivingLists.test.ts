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
});
