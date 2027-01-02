import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import { ValidationMode } from '@/schema-form/core/engine';
import type { ArrayNode, FieldNode } from '@/schema-form/core/surface';

/** Validate rows whose x shows while its n is at least that of the first row, then insert a row that hides the first x. */
const insertRow = async (first: number, second: number) => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        rows: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              n: { type: 'number' },
              x: { type: 'number', minimum: 0, controls: { active: '../n >= /rows/0/n' } },
            },
          },
        },
      },
    },
    defaultValue: { rows: [{ n: 1, x: first }, { n: 2, x: second }] },
    validator: createTestValidator(),
    validationMode: ValidationMode.OnRequest,
  }) as FieldNode;
  const survivor = root.find('/rows/1/x')!;
  await root.validate();
  (root.find('/rows') as ArrayNode).insert(0, { n: 2, x: 0 });
  expect(root.find('/rows/1/x')).toBeNull();
  expect(root.find('/rows/2/x')).toBe(survivor);
  return { root, survivor };
};

/** The addresses of a list of issues. */
const paths = (issues: readonly { dataPath: string }[]) => issues.map(({ dataPath }) => dataPath);

it('drops the issue of a field that left inside a row that moved', async () => {
  const { root, survivor } = await insertRow(-1, 1);
  expect(paths(root.globalErrors)).toEqual([]);
  expect(paths(survivor.errors)).toEqual([]);
});

it('moves the issue of a field that stays when the field before it left', async () => {
  const { root, survivor } = await insertRow(1, -1);
  expect(paths(root.globalErrors)).toEqual(['/rows/2/x']);
  expect(paths(survivor.errors)).toEqual(['/rows/2/x']);
});

it('tells the fields apart when both have an issue', async () => {
  const { root, survivor } = await insertRow(-1, -2);
  expect(paths(root.globalErrors)).toEqual(['/rows/2/x']);
  expect(paths(survivor.errors)).toEqual(['/rows/2/x']);
});
