import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import { ValidationMode } from '../foundations/types/state';

it('clears a live child omitted by a whole injection before its parent leaves', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        start: {
          type: 'boolean',
          controls: {
            inject: (value) => (value ? { '../o': { z: 'middle' } } : {}),
          },
        },
        o: {
          type: 'object',
          controls: { active: '/on === true' },
          properties: {
            y: { type: 'string' },
            z: { type: 'string' },
          },
        },
        close: {
          type: 'boolean',
          controls: {
            derived: '/o/z === "middle" ? true : /close',
            inject: (value) => (value ? { '../on': false } : {}),
          },
        },
      },
    },
    defaultValue: { on: true, o: { y: 'initial', z: 'initial' } },
    validationMode: ValidationMode.None,
  });
  const listener = vi.fn();
  root.subscribe(listener);
  root.find('/start')!.setValue(true);
  expect(root.value).toEqual({ on: false, start: true, close: true });
  expect(root.inactiveValues).toEqual([{ path: '/o', value: { z: 'middle' } }]);
  expect(listener).toHaveBeenCalledOnce();
});
