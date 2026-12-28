import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import { ValidationMode } from '../foundations/types/state';
import { WriteOption } from '../foundations/types/value';

it('keeps the text of a field that leaves and returns, and lets a later write change its type', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        kind: { type: 'string' },
        write: {
          type: 'boolean',
          controls: {
            inject: (value) => (value ? { '../o/y': 'named' } : {}),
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
          oneOf: [
            {
              controls: { active: '/kind === "text"' },
              properties: {
                y: { type: 'string' },
              },
            },
            {
              controls: { active: '/kind === "number"' },
              properties: { y: { type: 'number' } },
            },
          ],
        },
        switchKind: {
          type: 'boolean',
          controls: {
            derived: '/o/y === "named" ? true : /switchKind',
            inject: (value) => (value ? { '../kind': 'number' } : {}),
          },
        },
        closeAgain: {
          type: 'boolean',
          controls: {
            derived: '/kind === "number" ? true : /closeAgain',
            inject: (value) => (value ? { '../o/y': 7, '../on': false } : {}),
          },
        },
      },
    },
    defaultValue: { on: true, kind: 'text', o: { y: 'old' } },
    validationMode: ValidationMode.None,
  });
  root.setValue({ on: false, write: true, reopen: true }, WriteOption.Merge);
  expect(root.value).toEqual({
    on: true,
    kind: 'text',
    write: true,
    reopen: true,
    o: { y: 'old' },
  });

  root.find('/o/y')!.setValue('named');
  expect(root.value).toMatchObject({
    on: false,
    kind: 'number',
    switchKind: true,
    closeAgain: true,
  });
  expect(root.inactiveValues).toEqual([{ path: '/o', value: { y: 7 } }]);
});
