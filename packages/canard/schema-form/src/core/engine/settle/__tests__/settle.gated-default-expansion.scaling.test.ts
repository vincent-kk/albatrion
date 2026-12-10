import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { mountPublicTree } from './fixtures/mountPublicTree';

it('reports a budget error when a gate repeatedly demands another default', () => {
  expect(() =>
    mountPublicTree(
      {
        type: 'object',
        properties: {
          allow: { type: 'boolean' },
          rows: {
            type: 'array',
            default: [{}],
            items: { $ref: '#/$defs/Item' },
          },
        },
        $defs: {
          Item: {
            type: 'object',
            properties: {
              enabled: { type: 'boolean', default: true },
              next: {
                type: 'array',
                default: [{}],
                items: { $ref: '#/$defs/Item' },
                controls: { active: '../enabled === true' },
              },
              distant: {
                type: 'boolean',
                controls: { active: '#/allow === true' },
              },
            },
          },
        },
      },
      { allow: true },
    ),
  ).toThrow(expect.objectContaining({ code: FormErrorCode.BudgetExceeded }));
});
