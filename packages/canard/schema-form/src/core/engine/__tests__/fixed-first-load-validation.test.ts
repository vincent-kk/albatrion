import { expect, it, vi } from 'vitest';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';

import { dispatchMount, dispatchValidate, subscribeFieldNode } from '../write';
import { createTestTree } from './fixtures/createTestTree';

// filid:contract fixed-first-load-validation
it('T9 selects synchronous guards while whole compilation stays deferred on the authored copy', async () => {
  const schema = {
    type: 'object',
    properties: {
      kind: { type: 'string', default: 'a' },
      value: { type: 'string', default: 'x' },
    },
    if: { properties: { kind: { const: 'a' } } },
    then: { properties: { value: { minLength: 2 } } },
    else: { properties: { value: { maxLength: 0 } } },
  };
  const run = async () => {
    const validator = createTestValidator();
    const compile = vi.spyOn(validator, 'compile');
    const compileGuard = vi.spyOn(validator, 'compileGuard');
    const { root } = createTestTree(schema, validator);
    root.runtime.validationMode = 2;
    const deliveries: unknown[] = [];
    subscribeFieldNode(root, (event) => deliveries.push(event));
    dispatchMount(root, undefined, undefined, { deferValidation: true });
    expect(compile).not.toHaveBeenCalled();
    expect(compileGuard).toHaveBeenCalledTimes(1);
    expect(root.__childrenByName__!.value.__schema__.schema).toMatchObject({
      minLength: 2,
    });
    const issues = await dispatchValidate(root);
    expect(compile).toHaveBeenCalledTimes(1);
    expect(compile.mock.calls[0][0]).toMatchObject({
      if: schema.if,
      then: schema.then,
      else: schema.else,
    });
    expect(issues.some((issue) => issue.keyword === 'minLength')).toBe(true);
    await dispatchValidate(root);
    expect(compile).toHaveBeenCalledTimes(1);
    return {
      issues,
      deliveries,
      value: root.__outputValue__,
      schema: root.__childrenByName__!.value.__schema__.schema,
      revision: root.__revisionLedger__,
      commit: root.runtime.commitNumber,
    };
  };
  const actual = await run();
  const oracle = await run();
  expect(actual).toEqual(oracle);
});
