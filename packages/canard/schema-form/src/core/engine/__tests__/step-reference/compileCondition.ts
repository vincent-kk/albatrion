import { hasOwnProperty } from '@winglet/common-utils/lib';

import { isRecord } from './isRecord';
import { same } from './same';
import type { Value } from './types';

/** A pure synchronous decision over the condition host's emitted view. */
export type ConditionPredicate = (view: Value) => boolean;

/** Compile a condition, or return undefined when its vocabulary is unavailable. */
export type ConditionProvider = (
  schema: Value,
) => ConditionPredicate | undefined;

/**
 * Compile the small JSON Schema predicate vocabulary used by ordinary model forms.
 * @param schema - Authored condition, inspected without writing to it.
 * @returns A predicate on the host view if every keyword is understood.
 */
export function compileCondition(
  schema: Value,
): ConditionPredicate | undefined {
  if (typeof schema === 'boolean') return () => schema;
  if (!isRecord(schema)) return undefined;
  const predicates: ConditionPredicate[] = [];
  for (const [keyword, value] of Object.entries(schema)) {
    if (keyword === 'const') predicates.push((input) => same(input, value));
    else if (keyword === 'enum' && Array.isArray(value))
      predicates.push((input) =>
        value.some((candidate) => same(input, candidate)),
      );
    else if (
      keyword === 'required' &&
      Array.isArray(value) &&
      value.every((name) => typeof name === 'string')
    )
      predicates.push(
        (input) =>
          !isRecord(input) ||
          value.every((name) => hasOwnProperty(input, name)),
      );
    else if (keyword === 'properties' && isRecord(value)) {
      const checks = compileProperties(value);
      if (!checks) return undefined;
      predicates.push(
        (input) =>
          !isRecord(input) ||
          checks.every(
            ([name, test]) => !hasOwnProperty(input, name) || test(input[name]),
          ),
      );
    } else return undefined;
  }
  return (input) => predicates.every((test) => test(input));
}

/**
 * Compile each named child of an object condition.
 * @param properties - Condition schemas under properties.
 * @returns Complete child restrictions if each can be represented.
 */
function compileProperties(
  properties: Record<string, unknown>,
): [string, ConditionPredicate][] | undefined {
  const checks: [string, ConditionPredicate][] = [];
  for (const [name, condition] of Object.entries(properties)) {
    const test = compileCondition(condition);
    if (!test) return undefined;
    checks.push([name, test]);
  }
  return checks;
}
