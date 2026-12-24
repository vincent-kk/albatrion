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

  it('runs the formula of every row on the siblings of that row', () => {
    const branch = {
      type: 'object',
      properties: {
        amount: { type: 'number' },
        total: { type: 'number', controls: { derived: '../amount + 1' } },
        children: { type: 'array', items: { $ref: '#/$defs/branch' } },
      },
    };
    const { outputs } = replayInputs(
      { ...branch, $defs: { branch } } as AuthoredSchema,
      { amount: 1, children: [{ amount: 2, children: [{ amount: 3 }] }] },
      [],
    );
    expect(outputs).toEqual([
      {
        amount: 1,
        total: 2,
        children: [
          { amount: 2, total: 3, children: [{ amount: 3, total: 4 }] },
        ],
      },
    ]);
  });
});
