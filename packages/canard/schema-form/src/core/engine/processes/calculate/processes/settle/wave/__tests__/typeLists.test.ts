import { expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;
const text = { type: ['number', 'string'] } as const;
const record = {
  type: ['object', 'null'],
  properties: { a: { ...number, default: 3 } },
} as const;
const form = (properties: Record<string, object>, narrowed?: object) =>
  ({
    type: 'object',
    properties: { on: number, ...properties },
    ...(narrowed && {
      allOf: [{ controls: { active: './on === 1' }, properties: narrowed }],
    }),
  }) as unknown as AuthoredSchema;

/** Every output is the answer of the Lean model. */
it.each<[string, AuthoredSchema, unknown, Input[], unknown[]]>([
  [
    'reads a value as the first of its types that can hold it',
    form({ s: text }),
    { s: 'a' },
    [
      { set: ['/s', 1] },
      { set: ['/s', '1'] },
      { set: ['/s', true] },
      { set: ['/s', null] },
    ],
    [{ s: 'a' }, { s: 1 }, { s: '1' }, { s: 'true' }, {}],
  ],
  [
    'reads the kept source again when a fragment narrows the list and leaves',
    form({ s: text }, { s: number }),
    { on: 0, s: 'x' },
    [{ set: ['/on', 1] }, { set: ['/on', 0] }],
    [{ on: 0, s: 'x' }, { on: 1 }, { on: 0, s: 'x' }],
  ],
  [
    'shows no child of an object that is null',
    form({
      o: record,
      z: { ...number, default: 1, controls: { active: '../o/a === 3' } },
    }),
    { o: null },
    [{ set: ['/o', {}] }, { set: ['/o', null] }],
    [{ o: null }, { o: { a: 3 }, z: 1 }, { o: null }],
  ],
  [
    'replaces null with an empty record that is merged into it',
    form({ o: { ...record, properties: { a: number } } }),
    { o: null },
    [{ merge: { o: {} } }],
    [{ o: null }, {}],
  ],
  [
    'keeps null rows apart from vacant ones',
    form({ r: { type: 'array', items: record } }),
    { r: [null, {}, { a: 1 }] },
    [
      { push: ['/r', null] },
      { push: ['/r'] },
      { set: ['/r', [{ a: 2 }, null]] },
    ],
    [
      { r: [null, { a: 3 }, { a: 1 }] },
      { r: [null, { a: 3 }, { a: 1 }, null] },
      { r: [null, { a: 3 }, { a: 1 }, null, { a: 3 }] },
      { r: [{ a: 2 }, null] },
    ],
  ],
  [
    'shows the children once null is no value of the object, and gives them their defaults',
    form({ o: record }, { o: { type: 'object' } }),
    { on: 0, o: null },
    [{ set: ['/on', 1] }],
    [
      { on: 0, o: null },
      { on: 1, o: { a: 3 } },
    ],
  ],
  [
    'keeps a null that becomes a value when the narrowing ends',
    form({ o: record }, { o: { type: 'object' } }),
    { on: 1, o: { a: 1 } },
    [{ set: ['/o', null] }, { set: ['/on', 0] }],
    [{ on: 1, o: { a: 1 } }, { on: 1 }, { on: 0, o: null }],
  ],
])('%s', (_title, schema, initial, inputs, outputs) => {
  expect(replayInputs(schema, initial, inputs).outputs).toEqual(outputs);
});
