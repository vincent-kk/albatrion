import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import { FieldNodeEventType } from '../structures/record';
import { ValidationMode } from '../foundations/types/state';
import { FieldNodeWriteKind, WriteOption } from '../foundations/types/value';

it('shows a key the caller names like a hidden field, and leaves the field to its own source', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        o: {
          type: 'object',
          properties: {
            shown: { type: 'string' },
            held: { type: 'string', controls: { active: '/open === true' } },
          },
        },
        source: {
          type: 'string',
          controls: {
            inject: (value) =>
              typeof value === 'string' ? { '../o/held': value } : {},
          },
        },
      },
    },
    defaultValue: { open: false, o: { shown: 'old', held: 'held0' } },
    validationMode: ValidationMode.None,
  });
  const listener = vi.fn();
  root.find('/o')!.subscribe(listener);
  root.setValue(
    { o: { shown: 'caller', held: 'covered' }, source: 'rule' },
    WriteOption.Merge,
  );
  expect(root.find('/o')!.value).toEqual({ shown: 'caller', held: 'covered' });
  expect(root.inactiveValues).toEqual([{ path: '/o/held', value: 'held0' }]);
  expect(listener).toHaveBeenCalledOnce();
  expect(
    listener.mock.lastCall?.[0].options[FieldNodeEventType.UpdateValue],
  ).toEqual({ source: FieldNodeWriteKind.CallerPartial });
  root.find('/open')!.setValue(true);
  expect(root.find('/o')!.value).toEqual({ shown: 'caller', held: 'held0' });
});
