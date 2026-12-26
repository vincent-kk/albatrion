import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { FormWarningCode } from '@/schema-form/errors';

import { step } from '../../../../../__tests__/step-reference/step';

it('refuses writes to a field held across a committed node type change', () => {
  const schema = {
    type: 'object',
    properties: { open: { type: 'boolean' }, numeric: { type: 'boolean' } },
    allOf: [
      {
        controls: { active: './open && !./numeric' },
        properties: { shared: { type: 'string' } },
      },
      {
        controls: { active: './open && ./numeric' },
        properties: { shared: { type: 'number' } },
      },
    ],
  } as const;
  const value = { open: true, numeric: false, shared: '7' };
  const root = nodeFromJSONSchema({ jsonSchema: schema, defaultValue: value });
  let reference = step(schema, undefined, { kind: 'load', value });
  expect(root.outputValue).toEqual(reference.readings.get('')?.output);
  const held = root.find('/shared');
  const instance = reference.readings.get('/shared')?.instance;
  if (!held || instance === undefined) throw Error('Expected a live field');

  root.find('/numeric')!.setValue(true);
  reference = step(schema, reference.state, { path: '/numeric', value: true });
  expect(root.find('/shared')).not.toBe(held);
  expect(held.value).toBe('7');
  // The number field reads the source the string field left.
  const switched = { open: true, numeric: true, shared: 7 };
  expect(root.outputValue).toEqual(switched);

  const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  try {
    held.setValue('8');
    reference = step(schema, reference.state, {
      kind: 'setHeld',
      instance,
      value: '8',
    });
    expect(root.outputValue).toEqual(switched);
    expect(warning).toHaveBeenCalledExactlyOnceWith(
      FormWarningCode.DetachedNodeWrite,
      expect.any(String),
      { path: '/shared' },
    );

    warning.mockClear();
    root.find('/open')!.setValue(false);
    reference = step(schema, reference.state, { path: '/open', value: false });
    expect(root.outputValue).toEqual(reference.readings.get('')?.output);
    held.setValue('9');
    reference = step(schema, reference.state, {
      kind: 'setHeld',
      instance,
      value: '9',
    });
    expect(root.outputValue).toEqual(reference.readings.get('')?.output);
    expect(warning).toHaveBeenCalledExactlyOnceWith(
      FormWarningCode.DetachedNodeWrite,
      expect.any(String),
      { path: '/shared' },
    );
  } finally {
    warning.mockRestore();
  }
});
