import { isArray, isPlainObject } from '@winglet/common-utils/filter';

/** A name of the fragment's object compared with a number or a text, which an `if` states exactly. */
const COMPARISON = /^\.\/([A-Za-z_]\w*) === (-?\d+|"[^"]*"|'[^']*')$/;
/** Keywords whose value is data and holds no schema. */
const DATA_KEYWORDS = ['default', 'const', 'enum'];
/** Keywords whose value names schemas: a name there is no keyword, even one spelled like it. */
const NAMING_KEYWORDS = [
  'properties',
  'patternProperties',
  '$defs',
  'definitions',
  'dependentSchemas',
];

/**
 * Write the condition of every `allOf` fragment that compares a name of its object as an `if` and `then` of the same
 * meaning. Every other condition keeps its `active`.
 * @param schema - A schema whose conditions are `active`; not changed.
 * @returns The schema with `if`.
 * @throws Error when it has no such fragment, because the form would then check nothing about an `if`.
 */
export function writeConditionsAsIf(
  schema: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  let written = 0;
  const visit = (value: unknown): unknown => {
    if (isArray(value)) return value.map(visit);
    if (!isPlainObject(value)) return value;
    const copy = mapEntries(value, (part, key) => {
      if (DATA_KEYWORDS.includes(key)) return structuredClone(part);
      return NAMING_KEYWORDS.includes(key) && isPlainObject(part)
        ? mapEntries(part, visit)
        : visit(part);
    });
    if (isArray(copy.allOf)) copy.allOf = copy.allOf.map(writeFragment);
    return copy;
  };
  const writeFragment = (fragment: unknown): unknown => {
    if (!isPlainObject(fragment)) return fragment;
    const { controls, ...rest } = fragment;
    if (!isPlainObject(controls)) return fragment;
    const { active, ...others } = controls;
    const [, name, literal] = COMPARISON.exec(String(active)) ?? [];
    if (!name || !literal) return fragment;
    written++;
    return {
      if: {
        type: 'object',
        properties: { [name]: { const: readLiteral(literal) } },
        required: [name],
      },
      then: {
        ...rest,
        ...(Object.keys(others).length > 0 && { controls: others }),
      },
    };
  };
  const result = visit(schema) as Record<string, unknown>;
  if (!written) throw new Error('No condition of the form can be an `if`');
  return result;
}

/** Copy an object with every value read anew, in the same order. */
const mapEntries = (
  value: Readonly<Record<string, unknown>>,
  read: (part: unknown, key: string) => unknown,
): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(value).map(([key, part]) => [key, read(part, key)]),
  );

/** Read a literal of an expression, whose text can stand in single quotes. */
const readLiteral = (literal: string): unknown =>
  literal.startsWith("'") ? literal.slice(1, -1) : JSON.parse(literal);
