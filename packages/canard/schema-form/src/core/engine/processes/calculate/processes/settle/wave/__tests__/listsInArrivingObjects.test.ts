import { describe, expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;

/** Create a form whose object `b` holds a list. A fragment of the row declares `r`, with a default, where `active` holds. */
const holding = (active: string) =>
  ({
    type: 'object',
    properties: {
      b: {
        type: ['object', 'null'],
        properties: {
          l: {
            type: 'array',
            items: {
              type: 'object',
              properties: { p: number },
              allOf: [
                {
                  controls: { active },
                  properties: { r: { ...number, default: 7 } },
                },
              ],
            },
          },
        },
      },
    },
  }) as AuthoredSchema;

type Write = (value: Record<string, unknown>) => Input;
type Case = [title: string, active: string, row: object, result: object];

/** Every result is the answer of the model. */
describe.each<[string, Write]>([
  ['merge', (value) => ({ merge: value })],
  ['overwrite', (value) => ({ overwrite: value })],
])('a row in an object that arrives by %s where null was', (_verb, write) => {
  const arrive = (active: string, row: object) =>
    replayInputs(holding(active), { b: null }, [write({ b: { l: [row] } })]);

  it.each<Case>([
    ['a number it reads', './p === 6', { p: 6, r: 9 }, { p: 6, r: 9 }],
    [
      'a text it reads as a number',
      './p === 6',
      { p: '6', r: 9 },
      { p: 6, r: 9 },
    ],
    ['a name nobody declares', './q === 3', { q: 3, r: 9 }, { q: 3, r: 9 }],
  ])(
    'gives the field of its fragment the written value, by %s',
    (_title, active, row, result) => {
      const { root, outputs } = arrive(active, row);
      expect(outputs[1]).toEqual({ b: { l: [result] } });
      expect(root.find('/b/l/0/r')?.value).toBe(9);
    },
  );

  it.each<Case>([
    [
      'a field has a value',
      './p === undefined',
      { p: 6, r: 9 },
      { p: 6, r: 9 },
    ],
    [
      'a name nobody declares has one',
      './q === undefined',
      { q: 3, r: 9 },
      { q: 3, r: 9 },
    ],
  ])(
    'keeps the name of a fragment that never applies, as %s',
    (_title, active, row, result) => {
      const { root, outputs } = arrive(active, row);
      expect(outputs[1]).toEqual({ b: { l: [result] } });
      expect(root.find('/b/l/0/r')).toBeNull();
    },
  );
});
