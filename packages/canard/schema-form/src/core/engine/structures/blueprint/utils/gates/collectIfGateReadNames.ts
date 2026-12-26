import { isArray } from '@winglet/common-utils/filter';

import { SCHEMA_TYPE_OBJECT } from '@/schema-form/constants/jsonSchemaTypes';
import {
  SCHEMA_KEYWORD_ALL_OF,
  SCHEMA_KEYWORD_ANY_OF,
  SCHEMA_KEYWORD_CONST,
  SCHEMA_KEYWORD_DEPENDENT_REQUIRED,
  SCHEMA_KEYWORD_ENUM,
  SCHEMA_KEYWORD_EXCLUSIVE_MAXIMUM,
  SCHEMA_KEYWORD_EXCLUSIVE_MINIMUM,
  SCHEMA_KEYWORD_MAX_LENGTH,
  SCHEMA_KEYWORD_MAXIMUM,
  SCHEMA_KEYWORD_MIN_LENGTH,
  SCHEMA_KEYWORD_MINIMUM,
  SCHEMA_KEYWORD_MULTIPLE_OF,
  SCHEMA_KEYWORD_NOT,
  SCHEMA_KEYWORD_ONE_OF,
  SCHEMA_KEYWORD_PATTERN,
  SCHEMA_KEYWORD_PROPERTIES,
  SCHEMA_KEYWORD_REQUIRED,
  SCHEMA_KEYWORD_TYPE,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

/** Value constraints inspect only the property value passed to their validator. */
const VALUE_KEYWORDS = [
  SCHEMA_KEYWORD_TYPE,
  SCHEMA_KEYWORD_CONST,
  SCHEMA_KEYWORD_ENUM,
  SCHEMA_KEYWORD_MINIMUM,
  SCHEMA_KEYWORD_MAXIMUM,
  SCHEMA_KEYWORD_EXCLUSIVE_MINIMUM,
  SCHEMA_KEYWORD_EXCLUSIVE_MAXIMUM,
  SCHEMA_KEYWORD_MULTIPLE_OF,
  SCHEMA_KEYWORD_MIN_LENGTH,
  SCHEMA_KEYWORD_MAX_LENGTH,
  SCHEMA_KEYWORD_PATTERN,
];

/**
 * Collect a complete top-level property read proof, rejecting unknown semantics.
 * @param schema - Opaque authored if condition; never executed by this analysis
 * @param names - Unique names accumulated across logical alternatives
 * @param property - Whether constraints apply to one already-recorded value
 * @returns True only when every keyword has a complete, conservative read proof
 */
export const collectIfGateReadNames = (
  schema: unknown,
  names: string[],
  property: boolean,
): boolean => {
  if (typeof schema === 'boolean') return true;
  if (!schema || typeof schema !== 'object' || isArray(schema)) return false;
  for (const [key, value] of Object.entries(schema)) {
    if (key === SCHEMA_KEYWORD_ALL_OF || key === SCHEMA_KEYWORD_ANY_OF || key === SCHEMA_KEYWORD_ONE_OF) {
      if (!isArray(value)) return false;
      for (let index = 0, count = value.length; index < count; index++)
        if (
          index in value &&
          !collectIfGateReadNames(value[index], names, property)
        )
          return false;
    } else if (key === SCHEMA_KEYWORD_NOT) {
      if (!collectIfGateReadNames(value, names, property)) return false;
    } else if (property && VALUE_KEYWORDS.indexOf(key) !== -1) continue;
    else if (key === SCHEMA_KEYWORD_TYPE) {
      if (value !== SCHEMA_TYPE_OBJECT) return false;
    } else if (key === SCHEMA_KEYWORD_PROPERTIES) {
      if (!value || typeof value !== 'object' || isArray(value)) return false;
      for (const [name, condition] of Object.entries(value)) {
        if (!collectIfGateReadNames(condition, names, true)) return false;
        if (!property) addNames(names, [name]);
      }
    } else if (key === SCHEMA_KEYWORD_REQUIRED) {
      if (!isNameList(value)) return false;
      if (!property) addNames(names, value);
    } else if (key === SCHEMA_KEYWORD_DEPENDENT_REQUIRED) {
      if (!value || typeof value !== 'object' || isArray(value)) return false;
      for (const [name, required] of Object.entries(value)) {
        if (!isNameList(required)) return false;
        if (!property) addNames(names, [name, ...required]);
      }
    } else return false;
  }
  return true;
};

/**
 * Tell whether an authored value lists property names; array holes are passed over.
 * @param value - Value of `required`, or of one `dependentRequired` entry
 * @returns Whether it is an array without any other kind of entry
 */
const isNameList = (value: unknown): value is string[] =>
  isArray(value) && value.every((name) => typeof name === 'string');

/**
 * Add names to the accumulated list, each once, in the order they are read.
 * @param names - List to extend
 * @param added - Names read by one keyword
 */
const addNames = (names: string[], added: readonly string[]): void => {
  for (const name of added) if (!names.includes(name)) names.push(name);
};
