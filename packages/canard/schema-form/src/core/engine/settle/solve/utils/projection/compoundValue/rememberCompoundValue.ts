import { observeCompoundValue } from './observeCompoundValue';
import { readSourceToken } from './utils/readSourceToken';

/**
 * Identify a model read bound to an immutable supplier without changing its reference.
 * @param value - Exact value that the caller observes
 * @param source - Reusable sealed source reconstruction, when one supplied the value
 * @returns The original value.
 */
export function rememberCompoundValue<Value>(value: Value, source?: object): Value {
  if (value !== null && (typeof value === 'object' || typeof value === 'function') &&
    (source || !observeCompoundValue.has(value)))
    observeCompoundValue.set(value, source && readSourceToken(source));
  return value;
}
