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

it('gives a formula the value at such a name, and runs it again when the value changes', () => {
  const schema = form({ z: { ...number, controls: { derived: '../m + 1' } } });
  const { outputs } = replayInputs(schema, { m: 1 }, [
    { merge: { m: 2 } },
    { set: ['', { m: 7 }] },
    { set: ['', {}] },
  ]);
  expect(outputs).toEqual([{ m: 1, z: 2 }, { m: 2, z: 3 }, { m: 7, z: 8 }, {}]);
});

it('gives a formula of a fragment the value at such a name', () => {
  const schema = {
    type: 'object',
    properties: { on: number },
    allOf: [
      {
        controls: { active: './on === 1' },
        properties: { z: { ...number, controls: { derived: '../m + 1' } } },
      },
    ],
  } as unknown as AuthoredSchema;
  const { outputs } = replayInputs(schema, { on: 1, m: 1 }, [
    { merge: { m: 4 } },
    { set: ['/on', 2] },
    { merge: { m: 6 } },
    { set: ['/on', 1] },
  ]);
  expect(outputs).toEqual([
    { on: 1, m: 1, z: 2 },
    { on: 1, m: 4, z: 5 },
    { on: 2, m: 4 },
    { on: 2, m: 6 },
    { on: 1, m: 6, z: 5 },
  ]);
});

/** The model has no text in formulas, no presentation rules and no watch; the decision gives these answers. */
it('reads a value without a field as it was written, in every rule', () => {
  const schema = form({
    text: { type: 'string', controls: { derived: 'typeof ../m' } },
    hidden: { ...number, controls: { active: '../on === 1' } },
    seen: {
      ...number,
      controls: {
        visible: '../m === "1"',
        readOnly: '../m === 1',
        disabled: '../hidden === 3',
        watch: ['../m', '../hidden'],
      },
    },
  });
  const { root } = replayInputs(schema, { on: 0, m: '1', seen: 0 }, []);
  const read = () => {
    const seen = root.find('/seen')!;
    const { isVisible, isReadOnly, isDisabled, watchValues } = seen;
    return [root.find('/text')?.value, isVisible, isReadOnly, isDisabled, watchValues];
  };
  expect(read()).toEqual(['string', true, false, false, ['1', undefined]]);
  root.setValue({ on: 0, m: 1, seen: 0, hidden: 3 });
  expect(read()).toEqual(['number', false, true, true, [1, 3]]);
  // The field has no value of its own, and the key goes as the field takes the name.
  root.find('/on')!.setValue(1);
  expect(read()).toEqual(['number', false, true, false, [1, undefined]]);
});
