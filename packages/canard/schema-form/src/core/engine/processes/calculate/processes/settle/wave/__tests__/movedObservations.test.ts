import { expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;
const derived = (expression: string) => ({
  ...number,
  controls: { derived: expression },
});
const node = { $ref: '#/$defs/node' };
/** A list whose first row and other rows take the declarations of one definition, or declare the same apart. */
const list = (row: object, isShared = true) =>
  ({
    type: 'object',
    properties: {
      r: isShared
        ? { type: 'array', prefixItems: [node], items: node }
        : { type: 'array', prefixItems: [row], items: row },
    },
    ...(isShared && { $defs: { node: row } }),
  }) as AuthoredSchema;
const row = (properties: object) => ({ type: 'object', properties });
const sibling = row({ v: number, d: derived('../v + 1') });

type Case = [
  title: string,
  schema: AuthoredSchema,
  rows: unknown[],
  inputs: readonly Input[],
  output: unknown[],
];

/** A value the caller wrote over a formula stays until what the formula reads changes. The outputs are the model's. */
it.each<Case>([
  [
    'keeps it where the same declaration reads the same',
    list(sibling),
    [{ v: 1, d: 9 }],
    [{ insert: ['/r', 0, { v: 1 }] }],
    [
      { v: 1, d: 2 },
      { v: 1, d: 9 },
    ],
  ],
  [
    'keeps it on the way back too',
    list(sibling),
    [{ v: 1, d: 91 }],
    [
      { insert: ['/r', 0, { v: 1 }] },
      { set: ['/r/1/d', 55] },
      { remove: ['/r', 0] },
    ],
    [{ v: 1, d: 55 }],
  ],
  [
    'calculates again once what it reads changes',
    list(sibling),
    [{ v: 1, d: 9 }],
    [{ insert: ['/r', 0, { v: 1 }] }, { set: ['/r/1/v', 3] }],
    [
      { v: 1, d: 2 },
      { v: 3, d: 4 },
    ],
  ],
  [
    'calculates again where another declaration says the same',
    list(sibling, false),
    [{ v: 1, d: 9 }],
    [{ insert: ['/r', 0, { v: 1 }] }],
    [
      { v: 1, d: 2 },
      { v: 1, d: 2 },
    ],
  ],
  [
    'keeps it below a list of the row',
    list(
      row({
        l: {
          type: 'array',
          items: row({ v: number, d: derived('/r/0/l/0/v + 1') }),
        },
      }),
    ),
    [{ l: [{ v: 7, d: 91 }] }],
    [{ insert: ['/r', 0, { l: [{ v: 7 }] }] }],
    [{ l: [{ v: 7, d: 8 }] }, { l: [{ v: 7, d: 91 }] }],
  ],
])('%s', (_title, schema, r, inputs, output) => {
  expect(replayInputs(schema, { r }, inputs).outputs.at(-1)).toEqual({
    r: output,
  });
});

it.each([
  ['the same handler', true, 99],
  ['another handler', false, 7],
])(
  'gives a moved row to %s, which has seen its value or not',
  (_title, isShared, kept) => {
    const inject = () => ({ '../h': 7 });
    const giving = () => ({ ...number, controls: { inject } });
    const schema = isShared
      ? list(row({ v: giving(), h: number }))
      : ({
          type: 'object',
          properties: {
            r: {
              type: 'array',
              prefixItems: [row({ v: giving(), h: number })],
              items: row({ v: giving(), h: number }),
            },
          },
        } as unknown as AuthoredSchema);
    const { outputs } = replayInputs(schema, { r: [{ v: 6 }] }, [
      { set: ['/r/0/h', 99] },
      { insert: ['/r', 0, { v: 7 }] },
    ]);
    expect(outputs[2]).toEqual({
      r: [
        { v: 7, h: 7 },
        { v: 6, h: kept },
      ],
    });
  },
);
