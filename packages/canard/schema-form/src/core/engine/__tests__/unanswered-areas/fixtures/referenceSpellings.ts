import type { AuthoredSchema } from '../../../foundations/types/jsonSchema';
import type { Form } from './playForm';

type Schema = Record<string, unknown>;

/** Levels of a definition that refers to itself, each with a copy of its own. No drawn value reaches the last one. */
const LEVELS = 4;
const PREFIX = '#/$defs/';

const isSchema = (value: unknown): value is Schema =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

/** Write every reference again, from the inside out. A reference that gives nothing takes the keyword or name around it along. */
function rewrite(
  value: unknown,
  replace: (reference: Schema) => unknown,
): unknown {
  if (Array.isArray(value)) return value.map((each) => rewrite(each, replace));
  if (!isSchema(value)) return value;
  if (typeof value.$ref === 'string') return replace(value);
  return Object.fromEntries(
    Object.entries(value).flatMap(([key, each]) => {
      const written = rewrite(each, replace);
      return written === undefined ? [] : [[key, written]];
    }),
  );
}

/** Copy the definition of every use; `place` tells what stands for a use. */
function copyDefinitions(
  { $defs, ...root }: Schema,
  place: (definition: unknown, reference: Schema) => unknown,
): unknown {
  const definitions = $defs as Record<string, unknown>;
  const copyAt = (path: readonly string[]) => (reference: Schema) => {
    const name = String(reference.$ref).slice(PREFIX.length);
    const level = path.filter((each) => each === name).length;
    if (level > LEVELS) return undefined;
    return place(
      rewrite(definitions[name], copyAt([...path, name])),
      reference,
    );
  };
  return rewrite(root, copyAt([]));
}

/** Ways to write one schema that brings a definition by references. All of them say the same. */
export const SPELLINGS: Record<string, (schema: Schema) => unknown> = {
  'something beside every reference': (schema) =>
    rewrite(schema, (reference) => ({ ...reference, $comment: 'beside' })),
  'a definition of its own for every use': (schema) => {
    const $defs: Record<string, unknown> = {};
    const root = copyDefinitions(schema, (definition, reference) => {
      const name = 'D' + Object.keys($defs).length;
      $defs[name] = definition;
      return { ...reference, $ref: PREFIX + name };
    }) as Schema;
    return { ...root, $defs };
  },
  'the definition itself where it is used': (schema) =>
    copyDefinitions(schema, (definition, { $ref: _reference, ...beside }) => ({
      ...(definition as Schema),
      ...beside,
    })),
};

/**
 * Write a form another way.
 * @param form - A form whose references give nothing beside `$ref` that their definition gives as well.
 * @param spelling - A name of `SPELLINGS`.
 */
export const spellForm = (form: Form, spelling: string): Form => ({
  ...form,
  name: form.name + ' with ' + spelling,
  schema: SPELLINGS[spelling]!(form.schema as Schema) as AuthoredSchema,
});
