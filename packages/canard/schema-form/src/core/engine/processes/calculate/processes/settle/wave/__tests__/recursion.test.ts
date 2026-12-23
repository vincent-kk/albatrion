import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { FormErrorCode } from '@/schema-form/errors';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { replayInputs } from './fixtures/replayInputs';

describe('a form that refers to itself', () => {
  it.each([undefined, {}, { next: { next: {} } }])(
    'fails its load with the structure limit when nothing ends the recursion (%j)',
    (defaultValue) => {
      const schema: AuthoredSchema = {
        type: 'object',
        properties: { next: { $ref: '#' } },
      };
      expect(() =>
        nodeFromJSONSchema({ jsonSchema: schema, defaultValue }),
      ).toThrow(
        expect.objectContaining({ code: FormErrorCode.BudgetExceeded }),
      );
    },
  );

  it('opens a row for each supplied item', () => {
    const schema: AuthoredSchema = {
      type: 'object',
      properties: {
        id: { type: 'number' },
        rows: { type: 'array', items: { $ref: '#' } },
      },
    };
    const { root, outputs } = replayInputs(
      schema,
      { id: 1, rows: [{ id: 2 }] },
      [{ push: ['/rows/0/rows', { id: 3 }] }],
    );
    expect(outputs[1]).toEqual({ id: 1, rows: [{ id: 2, rows: [{ id: 3 }] }] });
    expect(root.find('/rows/0/rows/0/rows/0')).toBeNull();
  });
});
