type Json = Record<string, unknown>;

/** Kinds whose alternatives leave the rest of the declaration as it is. A container has parts that belong to its type. */
const PLAIN = ['number', 'string', 'null'];

/** The ways to write one alternative. `define` puts a schema among the definitions of the form and refers to it. */
const SPELLINGS: readonly ((alternative: Json, define: (schema: Json) => Json) => Json)[] = [
  (alternative) => alternative,
  (alternative) => ({ allOf: [alternative] }),
  (alternative, define) => define(alternative),
  (alternative) => ({ oneOf: [alternative] }),
  (alternative) => ({ anyOf: [alternative] }),
];

/**
 * Write the types of the fields named `p` and of the definitions as alternatives: `{ type: ['string', 'null'] }` becomes
 * `{ anyOf: [{ type: 'string' }, { type: 'null' }] }`, in every spelling by turns. Two of three declarations change, so
 * those that write a `type` stand beside them.
 * @param schema - The schema of a form.
 * @param seed - Where the turns start.
 * @returns The new schema and the number of declarations it changed.
 */
export function offerTypesInstead(schema: Json, seed: number): { schema: Json; count: number } {
  const $defs: Json = {};
  let count = 0;
  let turn = seed;
  const define = (target: Json) => {
    const name = `offered${Object.keys($defs).length}`;
    $defs[name] = target;
    return { $ref: `#/$defs/${name}` };
  };
  const offer = (field: Json): Json => {
    if (Array.isArray(field.allOf)) return { ...field, allOf: field.allOf.map(offer) };
    const { type, ...rest } = field;
    const types = [type].flat() as string[];
    if (type === undefined || !types.every((name) => PLAIN.includes(name)) || turn++ % 3 === 2) return field;
    count++;
    const [first, second] = turn % 2 ? ['oneOf', 'anyOf'] : ['anyOf', 'oneOf'];
    return {
      ...rest,
      [first]: types.map((name, index) => SPELLINGS[(turn + index) % SPELLINGS.length]({ type: name }, define)),
      ...(turn % 5 === 0 && { [second]: [{ type }] }),
    };
  };
  const visit = (value: unknown, name?: string): unknown => {
    if (Array.isArray(value)) return value.map((item) => visit(item));
    if (typeof value !== 'object' || value === null || name === 'controls') return value;
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) =>
        key === 'p' && name === 'properties' || name === '$defs'
          ? [key, offer(item as Json)]
          : [key, visit(item, key)],
      ),
    );
  };
  const changed = visit(schema) as Json;
  const definitions = { ...(changed.$defs as Json | undefined), ...$defs };
  return {
    schema: Object.keys(definitions).length > 0 ? { ...changed, $defs: definitions } : changed,
    count,
  };
}
