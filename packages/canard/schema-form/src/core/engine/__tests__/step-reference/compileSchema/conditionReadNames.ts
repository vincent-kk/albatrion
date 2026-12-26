import { isRecord } from '../isRecord';
import type { Value } from '../types';

/** Tests whose dependencies fit within a property already named at the host. */
const localKeywords = [
  'type',
  'const',
  'enum',
  'minimum',
  'maximum',
  'exclusiveMinimum',
  'exclusiveMaximum',
  'multipleOf',
  'minLength',
  'maxLength',
  'pattern',
];

/**
 * Prove which host properties a condition can inspect, independent of its validator.
 * @param schema - Authored condition schema.
 * @returns Named reads in dependency discovery order, or undefined for a whole-host read.
 */
export function conditionReadNames(schema: Value): string[] | undefined {
  const names = new Set<string>();
  return inspect(schema, names) ? [...names] : undefined;
}

/**
 * Verify a complete property witness recursively.
 * @param schema - Condition or property constraint being inspected.
 * @param names - Top-level read set, absent inside a single named property.
 * @returns Whether all effects are described by those reads.
 */
function inspect(schema: Value, names?: Set<string>): boolean {
  if (typeof schema === 'boolean') return true;
  if (!isRecord(schema)) return false;
  for (const [keyword, value] of Object.entries(schema)) {
    if (names === undefined && localKeywords.includes(keyword)) continue;
    if (keyword === 'type' && value === 'object') continue;
    if (keyword === 'properties' && isRecord(value)) {
      for (const [name, child] of Object.entries(value)) {
        if (!inspect(child)) return false;
        names?.add(name);
      }
    } else if (keyword === 'required') {
      if (
        !Array.isArray(value) ||
        !value.every((name) => typeof name === 'string')
      )
        return false;
      for (const name of value) names?.add(name);
    } else if (keyword === 'dependentRequired' && isRecord(value)) {
      for (const [name, required] of Object.entries(value)) {
        if (
          !Array.isArray(required) ||
          !required.every((peer) => typeof peer === 'string')
        )
          return false;
        names?.add(name);
        for (const peer of required) names?.add(peer);
      }
    } else if (
      keyword === 'allOf' ||
      keyword === 'anyOf' ||
      keyword === 'oneOf'
    ) {
      if (
        !Array.isArray(value) ||
        !value.every((child) => inspect(child, names))
      )
        return false;
    } else if (keyword === 'not') {
      if (!inspect(value, names)) return false;
    } else return false;
  }
  return true;
}
