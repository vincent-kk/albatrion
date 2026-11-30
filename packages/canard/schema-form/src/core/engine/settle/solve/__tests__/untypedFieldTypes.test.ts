import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import type { ModelValue } from '../../types/modelData';
import { solve } from '../solve';
import { makeSolveInput } from './makeSolveInput';

/** Forms whose fields carry kinds that no selected declaration contributes as a type. */
const forms: readonly (readonly [string, Record<string, unknown>, ModelValue])[] =
  [
    ['a const without a type', { const: true }, undefined],
    ['an enum without a type', { enum: [1, 2] }, 2],
    [
      'unguarded alternatives of an object and null',
      {
        oneOf: [
          { type: 'object', properties: { a: { type: 'number' } } },
          { type: 'null' },
        ],
      },
      {},
    ],
    [
      'an unguarded nullable alternative under a property',
      {
        type: 'object',
        properties: {
          pet: {
            oneOf: [
              {
                type: ['object', 'null'],
                properties: { kind: { const: 'cat' } },
              },
              { type: 'object', properties: { kind: { const: 'dog' } } },
            ],
          },
        },
      },
      undefined,
    ],
    [
      'a virtual group',
      {
        type: 'object',
        properties: { from: { type: 'string' }, to: { type: 'string' } },
        options: { virtual: { span: { fields: ['from', 'to'] } } },
      },
      { from: 'a' },
    ],
  ];

it.each(forms)(
  'publishes the reference types for %s',
  (_label, schema, source) => {
    const result = solve(makeSolveInput(schema, source));
    const reference = step(schema, undefined, { kind: 'load', value: source });
    if (result.kind !== 'solved') throw new Error('Expected a complete solution');
    const live = [...reference.readings].filter(([, { isLive }]) => isLive);
    expect(live.length).toBeGreaterThan(0);
    for (const [path, reading] of live)
      expect(
        [...result.view.fields.values()].find(
          ({ context }) => context.dataPath === path,
        )?.types,
        path,
      ).toEqual(reading.types);
  },
);
