import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import { ValidationMode } from '../foundations/types/state';
import { WriteOption } from '../foundations/types/value';

it('keeps a hidden child of an object that leaves and returns, and of one a later write replaces', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        show: { type: 'boolean' },
        write: {
          type: 'boolean',
          controls: {
            inject: (value) =>
              value ? { '../o': { y: 'revived', held: 'early' } } : {},
          },
        },
        reopen: {
          type: 'boolean',
          controls: {
            inject: (value) => (value ? { '../on': true } : {}),
          },
        },
        o: {
          type: 'object',
          controls: { active: '/on === true' },
          properties: {
            y: { type: 'string' },
            held: { type: 'string', controls: { active: '/show === true' } },
          },
        },
        finish: {
          type: 'boolean',
          controls: {
            derived: '/o/y === "revived" ? true : /finish',
            inject: (value) =>
              value
                ? { '../on': false, '../o': { y: 'latest', held: 'late' } }
                : {},
          },
        },
      },
    },
    defaultValue: { on: true, o: { y: 'old', held: 'held0' } },
    validationMode: ValidationMode.None,
  });
  root.setValue({ on: false, write: true, reopen: true }, WriteOption.Merge);
  expect(root.value).toEqual({
    on: true,
    write: true,
    reopen: true,
    o: { y: 'old' },
  });
  expect(root.inactiveValues).toEqual([{ path: '/o/held', value: 'held0' }]);

  root.find('/finish')!.setValue(true);
  expect(root.find('/o')).toBeNull();
  expect(root.inactiveValues).toEqual([
    { path: '/o', value: { y: 'latest', held: 'held0' } },
  ]);
});
