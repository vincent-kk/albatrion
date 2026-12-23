import { expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;
const record = { type: 'object', properties: { a: number } } as const;
const shownWhen = (active: string) => ({
  ...number,
  default: 1,
  controls: { active },
});
const form = (properties: Record<string, object>) =>
  ({
    type: 'object',
    properties: { on: number, ...properties },
  }) as unknown as AuthoredSchema;

/** Every output is the answer of the Lean model. */
it.each<[string, AuthoredSchema, unknown, Input[], unknown[]]>([
  [
    'reads a key of the form, also after it changes',
    form({ z: shownWhen('../m === 1') }),
    { m: 1 },
    [{ merge: { m: 2 } }, { merge: { m: 1 } }],
    [{ z: 1, m: 1 }, { m: 2 }, { z: 1, m: 1 }],
  ],
  [
    'reads a part of the value of a key',
    form({ z: shownWhen('../l/0 === 1') }),
    { l: [1] },
    [{ merge: { l: [2] } }],
    [{ z: 1, l: [1] }, { l: [2] }],
  ],
  [
    'reads the key of each row',
    form({
      r: {
        type: 'array',
        items: { type: 'object', properties: { z: shownWhen('../b === 1') } },
      },
    }),
    { r: [{ b: 1 }, { b: 2 }] },
    [{ push: ['/r', { b: 1 }] }, { remove: ['/r', 0] }],
    [
      { r: [{ z: 1, b: 1 }, { b: 2 }] },
      { r: [{ z: 1, b: 1 }, { b: 2 }, { z: 1, b: 1 }] },
      { r: [{ b: 2 }, { z: 1, b: 1 }] },
    ],
  ],
  [
    'reads the key of an object while the object shows',
    form({
      o: { ...record, controls: { active: '../on === 1' } },
      z: shownWhen('../o/b === 1'),
    }),
    { on: 0, o: { b: 1 } },
    [{ set: ['/on', 1] }, { set: ['/on', 0] }],
    [{ on: 0 }, { on: 1, o: { b: 1 }, z: 1 }, { on: 0 }],
  ],
])(
  'a condition on a name no declaration offers %s',
  (_title, schema, initial, inputs, outputs) => {
    expect(replayInputs(schema, initial, inputs).outputs).toEqual(outputs);
  },
);

it('gives a formula no value at such a name', () => {
  const schema = form({ z: { ...number, controls: { derived: '../m' } } });
  const { outputs } = replayInputs(schema, { m: 1 }, [{ merge: { m: 2 } }]);
  expect(outputs).toEqual([{ m: 1 }, { m: 2 }]);
});
