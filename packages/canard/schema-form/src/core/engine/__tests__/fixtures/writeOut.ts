/** A part of an authored schema. */
type Schema = Readonly<Record<string, unknown>>;

/** What a definition is called when the copies made for its references are named after it. */
const COPY_MARK = '__';

/**
 * Give every reference of a form a definition of its own, so that no two ways lead to one declaration. The form means the same.
 * A judge of the engine reads it, so nothing of the engine takes part here.
 * @param form - A form whose references all lead to `$defs`, without a recursion.
 */
export function writeOut({ $defs = {}, ...form }: { $defs?: Schema } & Schema): Schema {
  const copies: Record<string, unknown> = {};
  let count = 0;
  const copy = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(copy);
    if (value === null || typeof value !== 'object') return value;
    return Object.fromEntries(
      Object.entries(value).map(([key, each]) => {
        if (key !== '$ref') return [key, copy(each)];
        const [, , name] = String(each).split('/');
        const own = name + COPY_MARK + count++;
        copies[own] = copy($defs[name]);
        return [key, '#/$defs/' + own];
      }),
    );
  };
  return { ...Object(copy(form)), $defs: copies };
}

/** Leave out what comes again later. */
const keepLast = (clauses: readonly string[]): string[] =>
  clauses.filter((clause, at) => clauses.lastIndexOf(clause) === at);

/**
 * Spell a shown schema for the comparison of a form with the one that is written out: with the names of the form, and without
 * what a way that is written out repeats: the order of the keys, and of equal clauses all but the last.
 * @param schema - The schema a field shows.
 */
export function spellShown(schema: Schema): string {
  const spell = (value: unknown): string =>
    JSON.stringify(value).replace(new RegExp(COPY_MARK + '\\d+', 'g'), '');
  return Object.keys(schema)
    .filter((key) => key !== '$defs')
    .sort()
    .map((key) => {
      const value = schema[key];
      return `${key}: ${key === 'allOf' && Array.isArray(value) ? keepLast(value.map(spell)).join() : spell(value)}`;
    })
    .join('; ');
}
