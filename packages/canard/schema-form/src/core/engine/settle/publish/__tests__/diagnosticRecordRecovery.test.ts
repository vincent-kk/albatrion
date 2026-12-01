import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { FormErrorCode } from '@/schema-form/errors';

import { step } from '../../../__tests__/step-reference/step';

it('writes to the surviving instance after diagnostic publication hid its record', () => {
  const schema = {
    type: 'object',
    properties: {
      go: { type: 'boolean' },
      p: { type: ['string', 'number'] },
      copy: { type: ['string', 'number'], controls: { derived: '../p' } },
      rate: { type: 'number' },
      manual: {
        type: 'number',
        controls: { active: '../copy !== "never"', derived: '../rate * 10' },
      },
    },
    allOf: [
      {
        controls: { active: './go === true && ./copy === 42' },
        properties: { p: { type: 'string' } },
      },
      {
        controls: { active: './go !== true || ./copy !== 42' },
        properties: { p: { type: 'number' } },
      },
    ],
  } as const;
  const value = { go: false, p: '42', rate: 1 };
  const root = nodeFromJSONSchema({
    jsonSchema: schema,
    defaultValue: value,
    errorReporter: { hasConsumer: () => true, report: () => undefined },
  });
  let reference = step(schema, undefined, { kind: 'load', value });
  const held = root.find('/manual')!;
  const instance = reference.readings.get('/manual')!.instance;
  held.setValue(999);
  reference = step(schema, reference.state, {
    kind: 'setHeld',
    instance,
    value: 999,
  });
  expect(() => root.find('/go')!.setValue(true)).toThrow(
    expect.objectContaining({ code: FormErrorCode.BudgetExceeded }),
  );
  reference = step(schema, reference.state, { path: '/go', value: true });
  expect(reference.error?.kind).toBe('solve');
  expect(root.outputValue).toEqual(reference.readings.get('')?.output);
  expect(Reflect.get(held, 'isDetached')).toBe(true);
  root.find('/go')!.setValue(false);
  reference = step(schema, reference.state, { path: '/go', value: false });
  expect(root.outputValue).toEqual(reference.readings.get('')?.output);
  expect(reference.readings.get('/manual')?.instance).toBe(instance);
  expect(Reflect.get(root.find('/manual')!, 'isDetached')).toBe(false);
  expect(Reflect.get(held, 'isDetached')).toBe(true);
  held.setValue(123);
  reference = step(schema, reference.state, {
    kind: 'setHeld',
    instance,
    value: 123,
  });
  expect(root.outputValue).toEqual(reference.readings.get('')?.output);
  expect(root.find('/manual')?.value).toBe(123);
});
