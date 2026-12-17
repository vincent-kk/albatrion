import { expect, it } from 'vitest';

import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import { dispatchMount, dispatchSetValue } from '../../dispatch';

it('refuses only a handler write of the wrong shape to a virtual group, reports it once and degrades the form', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      source: {
        type: 'string',
        controls: {
          injectTo: (value: unknown) =>
            value === 'A' ? { '../v': 'invalid', '../note': 'kept' } : {},
        },
      },
      note: { type: 'string' },
      real: { type: 'string' },
    },
    options: { virtual: { v: { fields: ['real'] } } },
  });
  dispatchMount(root, { real: 'initial' });
  let caught: unknown;
  try {
    dispatchSetValue(root.__childrenByName__!.source, 'A');
  } catch (error) {
    caught = error;
  }
  if (!(caught instanceof SchemaFormError))
    throw new Error('Expected one form error');
  expect(caught.code).toBe(FormErrorCode.InvalidVirtualNodeValues);
  expect(caught.details).toMatchObject({ path: '/v', sourcePath: '/source' });
  expect(root.__childrenByName__!.source.source).toBe('A');
  expect(root.__childrenByName__!.note?.source).toBe('kept');
  expect(root.__childrenByName__!.real.source).toBe('initial');
  expect(root.runtime.diagnostics).toMatchObject({
    status: 'degraded',
    cause: 'writeShape',
  });
});
