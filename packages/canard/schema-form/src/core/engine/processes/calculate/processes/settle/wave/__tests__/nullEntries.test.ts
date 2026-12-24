import { expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;
const object = (properties: object, rest: object = {}) =>
  ({ type: 'object', properties, ...rest }) as AuthoredSchema;
const nullable = (properties: object, rest: object = {}) =>
  object(properties, { ...rest, type: ['object', 'null'] });
/** `p` accepts null and shows while `g` is 1. Its field `f` lies two objects below. */
const appearing = (f: object) =>
  object({
    g: number,
    p: nullable(
      { s: object({ t: object({ f }) }) },
      { controls: { active: '/g === 1' } },
    ),
  });
const five = { s: { t: { f: 5 } } };

/** The outputs after the load are answers of the model. */
it.each<[string, AuthoredSchema, unknown, Input[], unknown[]]>([
  [
    'ends the values a field below kept, also for a later object',
    appearing(number),
    { g: 0, p: five },
    [{ merge: { g: 1, p: null } }, { merge: { p: { s: {} } } }],
    [{ g: 1, p: null }, { g: 1 }],
  ],
  [
    'ends the values that showed before the object left',
    appearing(number),
    { g: 1, p: five },
    [
      { set: ['/g', 0] },
      { merge: { g: 1, p: null } },
      { merge: { p: { s: {} } } },
    ],
    [{ g: 0 }, { g: 1, p: null }, { g: 1 }],
  ],
  [
    'gives no default to a field below',
    appearing({ ...number, default: 8 }),
    { g: 0 },
    [{ merge: { g: 1, p: null } }],
    [{ g: 1, p: null }],
  ],
])(
  'null in an object that appears %s',
  (_title, schema, initial, inputs, outputs) => {
    expect(replayInputs(schema, initial, inputs).outputs.slice(1)).toEqual(
      outputs,
    );
  },
);
