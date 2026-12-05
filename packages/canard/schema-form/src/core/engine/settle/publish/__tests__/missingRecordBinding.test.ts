import { expect, it, vi } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import { step } from '../../../__tests__/step-reference/step';
import { dispatchMount } from '../../../write';
import * as recordBindings from '../utils/record/recordBinding';

it('names the live field and template when publication cannot bind its node', () => {
  const schema = {
    type: 'object',
    properties: { value: { type: 'string' } },
  };
  const operation = { kind: 'load', value: { value: 'kept' } } as const;
  const reference = step(schema, undefined, operation);
  expect(reference.readings.get('/value')).toMatchObject({
    isLive: true,
    value: 'kept',
  });
  const { root } = createDispatchTree(schema);
  const binding = vi
    .spyOn(recordBindings, 'recordBinding')
    .mockReturnValueOnce(undefined);
  try {
    expect(() => dispatchMount(root, operation.value)).toThrow(
      /^Live field \/value has no public node binding \(template \d+\)$/,
    );
  } finally {
    binding.mockRestore();
  }
});
