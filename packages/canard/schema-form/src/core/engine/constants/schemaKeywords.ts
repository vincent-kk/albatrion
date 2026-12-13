import { DEFAULT_KEYWORDS } from '@winglet/json-schema/keyword';
import type { KeywordKind } from '@winglet/json-schema/keyword';

/**
 * Select the shared vocabulary keywords whose value has one of the given shapes.
 * @param kinds - Keyword kinds to include; dialect membership is ignored
 * @returns Keyword names in vocabulary order
 */
const selectKeywords = (kinds: readonly KeywordKind[]): readonly string[] => {
  const keywords: string[] = [];
  for (const descriptor of DEFAULT_KEYWORDS)
    if (kinds.includes(descriptor.kind)) keywords.push(descriptor.keyword);
  return keywords;
};

/** Keywords holding one subschema, or a tuple of subschemas when the value is an array. */
export const SCHEMA_SINGLE_KEYWORDS = selectKeywords(['schema', 'items']);

/** Keywords holding an ordered list of subschemas. */
export const SCHEMA_LIST_KEYWORDS = selectKeywords(['schemaList']);

/** Keywords mapping names to subschemas. */
export const SCHEMA_MAP_KEYWORDS = selectKeywords(['schemaMap', 'objectMap']);

/** JSON Schema conditional `if` keyword. */
export const SCHEMA_KEYWORD_IF = 'if';

/** JSON Schema conditional `then` keyword. */
export const SCHEMA_KEYWORD_THEN = 'then';

/** JSON Schema conditional `else` keyword. */
export const SCHEMA_KEYWORD_ELSE = 'else';

/** JSON Schema `allOf` applicator keyword. */
export const SCHEMA_KEYWORD_ALL_OF = 'allOf';

/** JSON Schema `anyOf` applicator keyword. */
export const SCHEMA_KEYWORD_ANY_OF = 'anyOf';

/** JSON Schema `oneOf` applicator keyword. */
export const SCHEMA_KEYWORD_ONE_OF = 'oneOf';

/** JSON Schema `not` applicator keyword. */
export const SCHEMA_KEYWORD_NOT = 'not';

/** JSON Schema `properties` keyword. */
export const SCHEMA_KEYWORD_PROPERTIES = 'properties';

/** JSON Schema `items` keyword. */
export const SCHEMA_KEYWORD_ITEMS = 'items';

/** JSON Schema `prefixItems` tuple keyword. */
export const SCHEMA_KEYWORD_PREFIX_ITEMS = 'prefixItems';

/** JSON Schema `additionalItems` keyword. */
export const SCHEMA_KEYWORD_ADDITIONAL_ITEMS = 'additionalItems';

/** JSON Schema `enum` constraint keyword. */
export const SCHEMA_KEYWORD_ENUM = 'enum';

/** JSON Schema `const` constraint keyword. */
export const SCHEMA_KEYWORD_CONST = 'const';

/** JSON Schema `default` value keyword. */
export const SCHEMA_KEYWORD_DEFAULT = 'default';

/** JSON Schema `required` property-list keyword. */
export const SCHEMA_KEYWORD_REQUIRED = 'required';

/** JSON Schema `readOnly` annotation keyword. */
export const SCHEMA_KEYWORD_READ_ONLY = 'readOnly';

/** JSON Schema `type` constraint keyword. */
export const SCHEMA_KEYWORD_TYPE = 'type';

/** JSON Schema `minimum` numeric bound keyword. */
export const SCHEMA_KEYWORD_MINIMUM = 'minimum';

/** JSON Schema `maximum` numeric bound keyword. */
export const SCHEMA_KEYWORD_MAXIMUM = 'maximum';

/** JSON Schema `exclusiveMinimum` numeric bound keyword. */
export const SCHEMA_KEYWORD_EXCLUSIVE_MINIMUM = 'exclusiveMinimum';

/** JSON Schema `exclusiveMaximum` numeric bound keyword. */
export const SCHEMA_KEYWORD_EXCLUSIVE_MAXIMUM = 'exclusiveMaximum';

/** JSON Schema `minLength` string bound keyword. */
export const SCHEMA_KEYWORD_MIN_LENGTH = 'minLength';

/** JSON Schema `maxLength` string bound keyword. */
export const SCHEMA_KEYWORD_MAX_LENGTH = 'maxLength';

/** JSON Schema `multipleOf` numeric divisor keyword. */
export const SCHEMA_KEYWORD_MULTIPLE_OF = 'multipleOf';

/** JSON Schema `pattern` regular-expression keyword. */
export const SCHEMA_KEYWORD_PATTERN = 'pattern';

/** JSON Schema `dependencies` draft-04/07 keyword. */
export const SCHEMA_KEYWORD_DEPENDENCIES = 'dependencies';

/** JSON Schema `dependentSchemas` keyword. */
export const SCHEMA_KEYWORD_DEPENDENT_SCHEMAS = 'dependentSchemas';

/** JSON Schema `dependentRequired` keyword. */
export const SCHEMA_KEYWORD_DEPENDENT_REQUIRED = 'dependentRequired';

/** JSON Schema `contains` array keyword. */
export const SCHEMA_KEYWORD_CONTAINS = 'contains';

/** JSON Schema `unevaluatedItems` keyword. */
export const SCHEMA_KEYWORD_UNEVALUATED_ITEMS = 'unevaluatedItems';

/** JSON Schema `unevaluatedProperties` keyword. */
export const SCHEMA_KEYWORD_UNEVALUATED_PROPERTIES = 'unevaluatedProperties';

/** JSON Schema `$ref` reference keyword. */
export const SCHEMA_KEYWORD_REFERENCE = '$ref';

/** JSON Schema `$id` canonical identifier keyword. */
export const SCHEMA_KEYWORD_ID = '$id';

/** JSON Schema draft-04 `id` identifier keyword. */
export const SCHEMA_KEYWORD_LEGACY_ID = 'id';
