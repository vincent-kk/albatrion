import { isArray } from '@winglet/common-utils/filter';

import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';

import type { Value } from '../types';

/**
 * Diagnose a proposed virtual write before any member receives a value.
 * @param path - Canonical address of the write target.
 * @param members - The target's tuple members, absent for an ordinary target.
 * @param value - Proposed value, with undefined clearing a virtual tuple.
 * @returns A shape error when a virtual target receives a nonmatching tuple.
 */
export function invalidVirtualWrite(
  path: string,
  members: readonly string[] | undefined,
  value: Value,
): SchemaFormError | undefined {
  if (!members || value === undefined) return;
  if (isArray(value) && value.length === members.length) return;
  return new SchemaFormError(
    FormErrorCode.InvalidVirtualNodeValues,
    'Invalid virtual node values at ' + path,
    { path, expected: members.length, received: value },
  );
}
