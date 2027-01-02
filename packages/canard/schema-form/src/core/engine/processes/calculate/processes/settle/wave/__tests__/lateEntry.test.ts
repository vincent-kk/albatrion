import { describe, expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;
/** A child that takes 5 when it appears, which it does while `on` is 1. */
const late = { ...number, default: 5, controls: { active: '/on === 1' } };
const record = (properties: object) =>
  ({ type: 'object', properties }) as AuthoredSchema;

describe('a child that appears below a parent without a value', () => {
  it.each<[string, AuthoredSchema, unknown, string]>([
    [
      'a write',
      record({ on: number, o: record({ y: late }) }),
      { on: 0 },
      '/on',
    ],
    [
      'a calculated value',
      record({
        x: number,
        on: { ...number, controls: { derived: '../x' } },
        o: record({ y: late }),
      }),
      { x: 0 },
      '/x',
    ],
  ])(
    'takes its default and creates the parent, opened by %s',
    (_title, schema, initial, address) => {
      const { root } = replayInputs(schema, initial, [{ set: [address, 1] }]);
      expect(root.find('/o')?.outputValue).toEqual({ y: 5 });
      expect(root.find('/o')?.source).toEqual({});
    },
  );

  it('fills a cleared row, but not a removed position', () => {
    const schema = record({
      on: number,
      rows: { type: 'array', items: record({ y: late }) },
    });
    const { outputs } = replayInputs(schema, { on: 0, rows: [{}, {}] }, [
      { set: ['/rows/0', undefined] },
      { remove: ['/rows', 1] },
      { set: ['/on', 1] },
    ]);
    expect(outputs.at(-1)).toEqual({ on: 1, rows: [{ y: 5 }] });
  });

  it('does not refill a field that stayed active and was cleared', () => {
    const schema = record({ on: number, o: record({ y: late }) });
    const { outputs } = replayInputs(schema, { on: 1 }, [
      { set: ['/o/y', undefined] },
      { set: ['/on', 1] },
      { set: ['/on', 0] },
      { set: ['/on', 1] },
    ]);
    expect(outputs).toEqual([
      { on: 1, o: { y: 5 } },
      { on: 1 },
      { on: 1 },
      { on: 0 },
      { on: 1, o: { y: 5 } },
    ]);
  });

  it('creates the source of a row for a value a formula gives below it', () => {
    const { root, outputs } = replayInputs(
      record({
        t: { type: 'string' },
        rows: {
          type: 'array',
          items: record({
            b: { ...number, controls: { derived: '../../../t' } },
          }),
        },
      }),
      { t: '5', rows: [undefined, 'q'] },
      [{ set: ['/t', 'x'] }],
    );
    expect(outputs[1]).toEqual({ t: 'x', rows: [{}, {}] });
    expect(root.find('/rows/0')?.source).toEqual({});
  });
});
