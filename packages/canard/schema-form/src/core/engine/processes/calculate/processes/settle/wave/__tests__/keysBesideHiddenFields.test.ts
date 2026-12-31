import { expect, it } from 'vitest';

import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';

import { type Input, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' };

/**
 * A row brings `{p: {z: 7}}` to a place that declares `p` with a field `z`. The object appears as `/a` turns on and shows `z` as a key of its own
 * until `/b` turns the field on. A handler of `/a` writes.
 */
const moveAndWrite = (
  entries: Readonly<Record<string, unknown>>,
  inputs: readonly Input[],
) => {
  const inject = (value: unknown) => (value === 1 ? entries : undefined);
  const { outputs } = replayInputs(
    {
      type: 'object',
      properties: {
        a: { ...number, controls: { inject } },
        b: number,
        r: {
          type: 'array',
          items: { type: 'object', properties: { p: { type: 'null' } } },
          prefixItems: [
            {
              type: 'object',
              properties: {
                p: {
                  type: 'object',
                  controls: { active: '/a === 1' },
                  properties: {
                    z: { ...number, controls: { active: '/b === 1' } },
                  },
                },
              },
            },
          ],
        },
      },
    } as unknown as AuthoredSchema,
    { r: [{}, { p: { z: 7 } }] },
    [{ remove: ['/r', 0] }, { set: ['/a', 1] }, ...inputs],
  );
  return outputs.slice(2).map((output) => (output as { r: unknown }).r);
};

/** Every value is the answer of the Lean model; the table `moved-rows-given-again` holds the wide forms. */
it.each<
  [string, Readonly<Record<string, unknown>>, readonly Input[], unknown[]]
>([
  [
    'gives the field that appears what the rule wrote, not the key',
    { '/b': 1, '/r/0/p': { z: 9 } },
    [],
    [[{ p: { z: 9 } }]],
  ],
  [
    'gives it an equal value as well',
    { '/b': 1, '/r/0/p': { z: 7 } },
    [],
    [[{ p: { z: 7 } }]],
  ],
  [
    'shows the key while the field is hidden, which keeps what its list was given anew with',
    { '/r': [{ p: { z: 9 } }] },
    [{ set: ['/b', 1] }],
    [[{ p: { z: 7 } }], [{ p: { z: 9 } }]],
  ],
])('%s', (_, entries, inputs, course) => {
  expect(moveAndWrite(entries, inputs)).toEqual(course);
});
