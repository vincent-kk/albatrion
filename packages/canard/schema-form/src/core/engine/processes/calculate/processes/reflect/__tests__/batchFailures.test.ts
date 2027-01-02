import { isArray } from '@winglet/common-utils/filter';
import { expect, it } from 'vitest';

import { SchemaFormError } from '@/schema-form/errors';

import { createDispatchTree } from '../../../../../__tests__/fixtures/createDispatchTree';
import { dispatchBatch, dispatchMount, dispatchSetValue } from '../../../../dispatch';

it('reports the failures of every batch member in call order at the outer end', () => {
  const { root, runtime } = createDispatchTree({
    type: 'object',
    properties: {
      first: { type: 'number', controls: { visible: '@.fail(../first)' } },
      second: { type: 'number', controls: { visible: '@.fail(../second)' } },
    },
  });
  runtime.context = {
    fail: (value: number) => {
      if (value === 1) throw new Error('first');
      if (value === 2) throw new Error('second');
      return true;
    },
  };
  dispatchMount(root, { first: 0, second: 0 });
  const { first, second } = root.__childrenByName__ ?? {};
  if (!first || !second) throw Error('Expected both live fields');
  let caught: unknown;
  try {
    dispatchBatch(root, () => {
      dispatchSetValue(first, 1);
      dispatchSetValue(first, 0);
      dispatchSetValue(second, 2);
    });
  } catch (error) {
    caught = error;
  }
  if (!(caught instanceof SchemaFormError)) throw Error('Expected form error');
  const errors = caught.details.errors;
  if (!isArray(errors)) throw Error('Expected ordered errors');
  expect(errors.map((error) => error.details.path)).toEqual([
    '/first',
    '/second',
  ]);
  expect(runtime.diagnostics).toMatchObject({
    status: 'degraded',
    cause: 'expression',
  });
});
