import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { FormErrorCode } from '@/schema-form/errors';
import type { JSONSchema } from '@/schema-form/types';

/**
 * Open a field that is a number while a condition finds text in it.
 * @param source - The value the field opens with.
 * @param omitEmpty - Whether the output leaves out an empty text.
 * @returns The form and the errors of the load.
 */
const openTypingGate = (source: string, omitEmpty: boolean | undefined) =>
  startSceneRun(
    {
      schema: {
        type: 'object',
        properties: {
          p: {
            type: ['string', 'number'],
            ...(omitEmpty === false && { options: { omitEmpty } }),
          },
        },
        allOf: [
          {
            controls: { active: 'typeof ./p === "string"' },
            properties: { p: { type: 'number' } },
          },
        ],
      } satisfies JSONSchema,
    },
    { p: source },
  );

it('reads nothing for its type gate where the output leaves the empty text out', () => {
  const { root, thrownErrors } = openTypingGate('', undefined);
  expect(thrownErrors).toEqual([]);
  const p = root.find('/p');
  expect(p?.source).toBe('');
  expect(p?.jsonSchema).toMatchObject({ type: ['string', 'number'] });
  expect(root.outputValue).toEqual({});
});

// The condition reads the text the field shows, and a number shows none of it, so the two never agree.
it.each([
  ['word', undefined],
  ['2', undefined],
  ['', false],
  ['word', false],
  ['2', false],
])(
  'discards a load whose type gate reads the text "%s" with omitEmpty %s',
  (source, omitEmpty) => {
    const { root, thrownErrors } = openTypingGate(source, omitEmpty);
    expect(thrownErrors).toEqual([`load ${FormErrorCode.BudgetExceeded}`]);
    expect(root.find('/p')).toBeNull();
  },
);
