import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { SetValueOption } from '@/schema-form/core/surface';

it('suppression keeps the held data, calculates conditions and types, and consumes rule edges', () => {
  const calls: unknown[] = [];
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        x: {
          type: 'number',
          controls: {
            injectTo: (value) => {
              calls.push(value);
              return { '../target': Number(value) * 10 };
            },
          },
        },
        d: { type: 'number', controls: { derived: '../x * 2' } },
        n: { type: ['string', 'number'] },
        target: { type: 'number' },
        born: {
          type: 'string',
          default: 'default',
          controls: { active: '../on === true' },
        },
        leaving: {
          type: 'string',
          controls: { active: '../on === false', unsetOnInactive: true },
        },
        unrelated: { type: 'boolean' },
      },
      allOf: [
        {
          controls: { active: './on === true' },
          properties: { n: { type: 'number' } },
        },
      ],
    },
    defaultValue: { on: false, x: 1, n: '7', leaving: 'held' },
  });
  const leaving = root.find('/leaving');
  if (!leaving) throw new Error('expected a live leaving field');
  calls.length = 0;
  root.setValue(
    { on: true, x: 3 },
    SetValueOption.Merge | SetValueOption.DisableAutomaticWrites,
  );
  expect(root.find('/born')?.path).toBe('/born');
  expect(root.find('/born')?.source).toBeUndefined();
  expect(root.find('/n')?.jsonSchema).toMatchObject({ type: ['number'] });
  expect(root.find('/n')?.value).toBe('7');
  expect(root.find('/n')?.source).toBe('7');
  expect(leaving.isPresent).toBe(false);
  expect(leaving.source).toBe('held');
  expect(root.find('/d')?.source).toBe(2);
  expect(root.find('/target')?.source).toBe(10);
  expect(calls).toEqual([3]);
  root.find('/unrelated')?.setValue(true);
  expect(root.find('/born')?.source).toBeUndefined();
  expect(leaving.source).toBe('held');
  expect(root.find('/d')?.source).toBe(2);
  expect(root.find('/target')?.source).toBe(10);
  expect(calls).toEqual([3]);
});

it('an enable option overrides a form-level default for one engine write', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        x: { type: 'number' },
        d: { type: 'number', controls: { derived: '../x * 2' } },
      },
    },
    defaultValue: { x: 1, d: 9 },
    disableAutomaticWrites: true,
  });
  const x = root.find('/x');
  if (!x) throw new Error('expected the source field');
  x.setValue(2);
  expect(root.find('/d')?.source).toBe(9);
  x.setValue(3, SetValueOption.EnableAutomaticWrites);
  expect(root.find('/d')?.source).toBe(6);
  x.setValue(5);
  expect(root.find('/d')?.source).toBe(6);
});
