import type { UnionSpec } from '../../../record';
import { readAcceptedValue } from './readAcceptedValue';

/**
 * Try the field's scalar conversions without discarding an unread source.
 * @param value - Raw caller input
 * @param spec - Type candidates supplied by the behavior row
 * @returns The accepted value or the original input
 */
export const interpret = (value: unknown, spec: UnionSpec): unknown =>
  readAcceptedValue(value, spec.kinds) ?? value;
