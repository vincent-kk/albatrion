import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { step } from '../../../__tests__/step-reference/step';
import { FieldNodeWriteKind, WriteOption } from '../../../foundations/types/value';
import { settleFieldNodeMount, settleFieldNodeValue } from '../processes/translate';

it('delivers a direct load failure after publishing the committed readings', () => {
  const schema = {
    type: 'object',
    properties: {
      source: {
        type: 'string',
        controls: {
          injectTo: () => ({ '/missing': 1, '/target': 'discarded' }),
        },
      },
      target: { type: 'string' },
    },
  };
  const initial = { source: 'fire', target: 'held' };
  const reference = step(schema, undefined, { kind: 'load', value: initial });
  const { root } = createTestTree(schema);
  expect(() =>
    settleFieldNodeMount(root, initial, WriteOption.Overwrite),
  ).toThrow(
    expect.objectContaining({ code: FormErrorCode.InjectTargetMissing }),
  );
  expect(root.__outputValue__).toEqual(reference.readings.get('')?.output);
  expect(reference.readings.get('/target')?.output).toBe('held');
});

it('publishes the refused reaction phase with the direct caller checkpoint', () => {
  const schema = {
    type: 'number',
    controls: { injectTo: (value: unknown) => ({ '': Number(value) + 1 }) },
  };
  const previous = step(schema, undefined, { kind: 'load', value: undefined });
  const reference = step(schema, previous.state, { path: '', value: 0 });
  const { root } = createTestTree(schema);
  settleFieldNodeMount(root, undefined, WriteOption.Overwrite);
  expect(() =>
    settleFieldNodeValue(
      root,
      0,
      WriteOption.Overwrite,
      FieldNodeWriteKind.CallerReplace,
    ),
  ).toThrow(expect.objectContaining({ code: FormErrorCode.BudgetExceeded }));
  expect(root.__outputValue__).toEqual(reference.readings.get('')?.output);
  expect(root.runtime.diagnostics).toMatchObject({
    status: 'degraded',
    cause: 'budget',
    exceededBudget: reference.error?.kind,
  });
  expect(root.runtime.diagnostics).toHaveProperty('iterations', 64);
});
