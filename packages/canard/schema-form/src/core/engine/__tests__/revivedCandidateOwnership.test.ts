import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import { ValidationMode } from '../foundations/types/state';
import { WriteOption } from '../foundations/types/value';

it('keeps the text source of a revived field that changes its candidate and leaves', () => {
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
  expect(root.value).toMatchObject({
    on: false,
    kind: 'number',
    switchKind: true,
    closeAgain: true,
  });

  root.setValue({ on: true, kind: 'text' }, WriteOption.Merge);
  const reopened = root.find('/o/y');
  expect(reopened).not.toBeNull();
  expect(reopened?.value).toBe('named');
});
