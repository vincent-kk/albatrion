import { describe, expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;
const list = { type: 'array', items: number };
/** `z` is a field only while `k` is 1. */
const record = {
  type: 'object',
  properties: { k: number },
  allOf: [{ controls: { active: './k === 1' }, properties: { z: number } }],
};
/** `v` has the first type while `mode` is 0 and the second while it is 1. */
const switching = (first: object, second: object) =>
  ({
    type: 'object',
    properties: { mode: number },
    allOf: [first, second].map((v, mode) => ({
      controls: { active: `./mode === ${mode}` },
      properties: { v },
    })),
  }) as AuthoredSchema;

const turn = (mode: number): Input => ({ set: ['/mode', mode] });

/** Every result is the answer of the Lean model. */
describe('a field that shows another type for a while', () => {
  it.each<[string, AuthoredSchema, Input[], unknown, unknown]>([
    [
      'keeps the keys of its object',
      switching(record, number),
      [],
      { k: 0, z: 5 },
      { k: 0, z: 5 },
    ],
    ['keeps the rows of its list', switching(list, number), [], [1, 2], [1, 2]],
    [
      'loses them when the other type is written',
      switching(record, number),
      [{ set: ['/v', 7] }],
      { k: 0, z: 5 },
      undefined,
    ],
  ])('%s', (_title, schema, between, v, result) => {
    const inputs = [turn(1), ...between, turn(0)];
    const { outputs } = replayInputs(schema, { mode: 0, v }, inputs);
    expect(outputs.at(-1)).toEqual({
      mode: 0,
      ...(result !== undefined && { v: result }),
    });
  });

  it('keeps both the original and the key of a hidden field', () => {
    const z = { ...number, controls: { active: '../k === 1' } };
    const object = { type: 'object', properties: { k: number, z } };
    const { outputs } = replayInputs(
      switching(object, number),
      { mode: 0, v: { k: 0, z: 5 } },
      [{ merge: { v: { z: 7 } } }, turn(1), turn(0), { set: ['/v/k', 1] }],
    );
    expect(outputs.slice(3)).toEqual([
      { mode: 0, v: { k: 0, z: 7 } },
      { mode: 0, v: { k: 1, z: 5 } },
    ]);
  });
});

describe('a value that arrives under another type', () => {
  const loaded: [string, object, unknown, unknown][] = [
    ['an object', record, { k: 0, z: 5 }, { z: 5 }],
    ['a list', list, [1, 2], [undefined, undefined]],
    [
      'an object without conditions',
      { type: 'object', properties: { k: number } },
      { k: 0, q: 1 },
      { q: 1 },
    ],
  ];

  it.each(loaded)(
    'gives nothing in %s to the fields of its type',
    (_title, type, v, result) => {
      const schema = switching(type, number);
      const byLoad = replayInputs(schema, { mode: 1, v }, [turn(0)]);
      expect(byLoad.outputs[1]).toEqual({ mode: 0, v: result });
      const byMerge = replayInputs(schema, { mode: 1 }, [
        { merge: { v } },
        turn(0),
      ]);
      expect(byMerge.outputs[2]).toEqual({ mode: 0, v: result });
    },
  );
});
