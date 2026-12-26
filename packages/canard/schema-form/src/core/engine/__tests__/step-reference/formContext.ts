import { clone } from '@winglet/common-utils/object';

import { OutsideReferenceError } from './OutsideReferenceError';
import { isRecord } from './isRecord';
import type { FormContext } from './types';

/**
 * Take an operation-owned snapshot of a form's data and function context.
 * @param value - Authored context, or absence for the empty context.
 * @returns Immutable-by-convention context data for the operation.
 */
export function formContext(value: FormContext | undefined): FormContext {
  const context = value ?? {};
  const ancestors = new Set<object>();

  /**
   * Verify that context is acyclic plain data with optional functions at leaves.
   * @param input - A value reachable from the context root.
   */
  function check(input: unknown): void {
    if (
      input === null ||
      ['string', 'number', 'boolean', 'function'].includes(typeof input)
    )
      return;
    if (
      !(Array.isArray(input) || isRecord(input)) ||
      ancestors.has(input) ||
      (!Array.isArray(input) &&
        ![null, Object.prototype].includes(Object.getPrototypeOf(input)))
    )
      throw new OutsideReferenceError('context: non-JSON value');
    ancestors.add(input);
    for (const nested of Object.values(input)) check(nested);
    ancestors.delete(input);
  }

  check(context);
  return clone(context);
}
