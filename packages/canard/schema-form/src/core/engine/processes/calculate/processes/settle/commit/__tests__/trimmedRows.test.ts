import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { isArrayNode } from '@/schema-form/core/surface';

it('publishes a row again when a longer list ends its omission', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        // Trailing omission is served in a form with a handler.
        source: { type: 'string', controls: { inject: () => undefined } },
        rows: {
          type: 'array',
          items: { type: 'string' },
          options: { omitTrailingEmpty: true },
        },
      },
    },
    defaultValue: { rows: [''] },
  });
  const rows = root.find('/rows');
  if (!isArrayNode(rows)) throw new Error('Expected an array');
  expect(root.find('/rows/0')?.outputValue).toBeUndefined();
  rows.push('a');
  expect(rows.outputValue).toEqual(['', 'a']);
  expect(root.find('/rows/0')?.outputValue).toBe('');
  rows.pop();
  expect(root.find('/rows/0')?.outputValue).toBeUndefined();
});

/** The number of rows a list showed is kept only while it leaves its end out: here it grows while it shows everything. */
it('tells the row before the last one when both leave a list that a piece trims again', () => {
  const events: string[] = [];
  const observed: unknown[] = [];
  const inject = (value: unknown, { dataPath }: { dataPath: string }) =>
    void (dataPath === '/rows/1' && observed.push(value));
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        on: { type: 'number' },
        rows: {
          type: 'array',
          items: { type: ['number', 'null'], controls: { inject } },
        },
      },
      allOf: [
        {
          controls: { active: './on === 1' },
          properties: { rows: { options: { omitTrailingEmpty: true } } },
        },
      ],
    },
    defaultValue: { on: 1, rows: [1, null, null] },
  } as unknown as Parameters<typeof nodeFromJSONSchema>[0]);
  root.find('/on')?.setValue(0);
  root.find('/rows/2')?.setValue(5);
  root.find('/on')?.setValue(1);
  expect(root.outputValue).toEqual({ on: 1, rows: [1, null, 5] });
  root.find('/rows/1')?.subscribe(() => void events.push('/rows/1'));
  observed.length = 0;
  root.find('/rows/2')?.setValue(null);
  expect(root.outputValue).toEqual({ on: 1, rows: [1] });
  expect(observed).toEqual([undefined]);
  expect(events).toEqual(['/rows/1']);
});
