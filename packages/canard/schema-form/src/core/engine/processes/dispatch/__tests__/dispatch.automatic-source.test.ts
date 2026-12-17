import { expect, it, vi } from 'vitest';

import { createDispatchTree } from '@/schema-form/core/engine/__tests__/fixtures/createDispatchTree';
import { FieldNodeEventType } from '@/schema-form/core/engine/structures/record';
import { FieldNodeWriteKind } from '@/schema-form/core/engine/foundations/types/value';

import { dispatchMount } from '../utils/entry/dispatchMount';
import { dispatchWriteInput } from '../utils/entry/dispatchWriteInput';
import { subscribeFieldNode } from '../utils/read/subscribeFieldNode';
import { getDispatchChild } from './fixtures/getDispatchChild';

it('EVENT-014 delivers the automatic source for a handler write and the input source for the typed field', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      typed: {
        type: 'string',
        controls: { injectTo: (value: unknown) => ({ '../copy': value }) },
      },
      copy: { type: 'string' },
    },
  });
  dispatchMount(root, { typed: 'old', copy: 'old' });
  const typed = getDispatchChild(root, 'typed');
  const copy = getDispatchChild(root, 'copy');
  const typedListener = vi.fn();
  const copyListener = vi.fn();
  subscribeFieldNode(typed, typedListener);
  subscribeFieldNode(copy, copyListener);
  dispatchWriteInput(typed, 'new');
  expect(copy.__value__).toBe('new');
  expect(
    typedListener.mock.calls[0][0].options[FieldNodeEventType.UpdateValue],
  ).toEqual({ source: FieldNodeWriteKind.Input });
  expect(
    copyListener.mock.calls[0][0].options[FieldNodeEventType.UpdateValue],
  ).toEqual({ source: FieldNodeWriteKind.Automatic });
});
