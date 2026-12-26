import { afterEach, expect, it, vi } from 'vitest';

import { createDispatchTree } from '@/schema-form/core/engine/__tests__/fixtures/createDispatchTree';
import { ValidationMode } from '@/schema-form/core/engine/foundations/types/state';
import {
  FormErrorCode,
  FormWarningCode,
  type FormErrorReporter,
} from '@/schema-form/errors';

import { dispatchLoadValidation } from '../utils/entry/dispatchLoadValidation';
import { dispatchMount } from '../utils/entry/dispatchMount';
import { dispatchSetValue } from '../utils/entry/dispatchSetValue';
import { dispatchUpdateSettings } from '../utils/entry/dispatchUpdateSettings';

afterEach(() => {
  vi.restoreAllMocks();
});

/**
 * Mount a form without a validator while validation is off, then turn validation on.
 * @param report - Error handler that receives the missing-validator warning
 * @returns The tree, ready for the load validation that reports the warning
 */
const activateWithoutValidator = (report: FormErrorReporter['report']) => {
  const tree = createDispatchTree({ type: 'string' }, undefined, undefined, {
    hasConsumer: () => true,
    report,
  });
  tree.runtime.validationMode = ValidationMode.None;
  dispatchMount(tree.root, 'kept');
  dispatchUpdateSettings(tree.root, {
    validationMode: ValidationMode.OnChange,
  });
  return tree;
};

// filid:contract dispatch-report
it('ERROR-029 refuses a write from the handler of the missing-validator warning', () => {
  const sink = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const report = vi.fn(() => dispatchSetValue(tree.root, 'from the handler'));
  const tree = activateWithoutValidator(report);

  dispatchLoadValidation(tree.root);

  expect(report).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      code: FormWarningCode.ValidatorMissing,
      origin: 'validate',
    }),
  );
  expect(tree.root.__value__).toBe('kept');
  expect(sink).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ code: FormErrorCode.WriteInObserver }),
  );
  dispatchSetValue(tree.root, 'after the handler');
  expect(tree.root.__value__).toBe('after the handler');
});

it('applies the settings its handler changes once the missing-validator warning is delivered', () => {
  const report = vi.fn(() =>
    dispatchUpdateSettings(tree.root, {
      validationMode: ValidationMode.OnRequest,
    }),
  );
  const tree = activateWithoutValidator(report);

  expect(dispatchLoadValidation(tree.root)).toBe(false);

  expect(report).toHaveBeenCalledOnce();
  expect(tree.runtime.validationMode).toBe(ValidationMode.OnRequest);
  expect(tree.runtime.applyPendingSettings).toBeUndefined();
});
