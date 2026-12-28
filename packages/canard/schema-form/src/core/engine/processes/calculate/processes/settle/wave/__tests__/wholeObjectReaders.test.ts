import { expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;

/** A fragment declares numbers in `place` while `on` is 1; `seen` shows by what the whole of `place` holds. */
const reading = (place: object, offered: object, active: string) =>
  ({
    type: 'object',
    properties: {
      on: number,
      place: {
        ...place,
        allOf: [{ controls: { active: '/on === 1' }, ...offered }],
      },
      seen: { ...number, default: 1, controls: { active } },
    },
  }) as AuthoredSchema;

type Case = [
  title: string,
  schema: AuthoredSchema,
  value: unknown,
  inputs: readonly Input[],
  outputs: unknown[],
];

/** The number the fragment declares cannot read the text, so the text shows nowhere. The outputs are the model's. */
it.each<Case>([
  [
    'an object whose name',
    reading(
      { type: 'object', properties: {} },
      { properties: { v: number } },
      '(/place)?.v !== undefined',
    ),
    { v: 'bad' },
    [],
    [{ on: 1 }],
  ],
  [
    'an object whose only name',
    reading(
      { type: 'object', properties: {} },
      { properties: { v: number } },
      '/place !== undefined',
    ),
    { v: 'bad' },
    [{ merge: { place: { v: 3 } } }],
    [{ on: 1 }, { on: 1, place: { v: 3 }, seen: 1 }],
  ],
  [
    'a list whose row',
    reading(
      { type: 'array', options: { omitTrailingEmpty: true } },
      { items: number },
      '(/place)?.length === 1',
    ),
    ['bad'],
    [],
    [{ on: 1 }],
  ],
])(
  'reads %s went to a field that cannot read it without the value',
  (_title, schema, value, inputs, outputs) => {
    const replayed = replayInputs(schema, { on: 1, place: value }, inputs);
    expect(replayed.outputs).toEqual(outputs);
  },
);
