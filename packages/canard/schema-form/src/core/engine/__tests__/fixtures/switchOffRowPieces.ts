import { isArray } from '@winglet/common-utils/filter';

type Schema = Record<string, unknown>;

/** How deep a definition is followed inside of a row. One that recurs goes on as it is written. */
const DEEPEST = 5;
const PIECE_LISTS: readonly string[] = ['allOf', 'oneOf', 'anyOf'];
const ROW_KEYS: readonly string[] = ['items', 'prefixItems', 'additionalItems'];
const IF_KEYS: readonly string[] = ['if', 'then', 'else'];
/** Relative addresses with their steps up: `./kind`, `.`, `../../on`. An address from the root begins with `/`. */
const RELATIVE = /(?:^|[^./\w)\]])((?:\.\.\/)*(?:\.\.?(?=\/|$|[^./\w])))/g;

/** A schema whose rows show what holds for every row. */
interface SwitchedOff {
  readonly schema: Schema;
  /** False where a definition goes deeper than it was followed, so that the fields of a row are not all switched off. */
  readonly isWhole: boolean;
}

const isObject = (value: unknown): value is Schema =>
  typeof value === 'object' && value !== null && !isArray(value);
const readControls = ({ controls }: Schema): Schema =>
  isObject(controls) ? controls : {};
const switchOff = (piece: Schema): Schema => ({
  ...piece,
  controls: { ...readControls(piece), active: false },
});

/**
 * Tell whether a condition reads a row or something in it.
 * @param depth - How far the field that states it lies below the row.
 */
const readsRow = (active: unknown, depth: number): boolean =>
  [...String(active ?? '').matchAll(RELATIVE)].some(
    ([, address]) => (address.match(/\.\./g)?.length ?? 0) <= depth,
  );

/**
 * Write a schema again without any piece or field that a value of a row chooses: a row of the result shows what holds for every
 * row of the schema. A definition that a row uses becomes one of its own, so that its other uses keep their pieces.
 * @param schema - An authored schema whose references name definitions of `$defs`.
 * @returns Undefined where a reference names something else.
 */
export function switchOffRowPieces(schema: Schema): SwitchedOff | undefined {
  const authored = isObject(schema.$defs) ? schema.$defs : {};
  const definitions: Schema = {};
  let isReadable = true;
  let isWhole = true;
  /** A condition beside a `$ref` and one of the definition it names choose alike. */
  const asksRow = (piece: Schema, depth: number): boolean => {
    if (readsRow(readControls(piece).active, depth)) return true;
    const target = authored[String(piece.$ref ?? '').replace('#/$defs/', '')];
    return isObject(target) && target !== piece && asksRow(target, depth);
  };
  const refer = (reference: string, depth: number | undefined): string => {
    const name = /^#\/\$defs\/([^/]+)$/.exec(reference)?.[1];
    if (name === undefined || !(name in authored)) {
      isReadable = false;
      return reference;
    }
    if (depth !== undefined && depth > DEEPEST) {
      isWhole = false;
      return refer(reference, undefined);
    }
    const own = depth === undefined ? name : `${name} at ${depth} of a row`;
    if (!(own in definitions)) {
      definitions[own] = undefined;
      definitions[own] = copy(authored[name], depth);
    }
    return `#/$defs/${own}`;
  };
  const copyPiece = (
    value: unknown,
    depth: number | undefined,
    isTagged = false,
  ) => {
    const piece = copy(value, depth);
    if (depth === undefined || !isObject(piece)) return piece;
    return isTagged || asksRow(value as Schema, depth)
      ? switchOff(piece)
      : piece;
  };
  const copyKey = (
    key: string,
    value: unknown,
    depth: number | undefined,
    host: Schema,
  ) => {
    if (key === '$ref') return refer(String(value), depth);
    if (PIECE_LISTS.includes(key)) {
      const isTagged = key !== 'allOf' && 'discriminator' in readControls(host);
      return (value as unknown[]).map((piece) =>
        copyPiece(piece, depth, isTagged),
      );
    }
    const below = depth === undefined ? undefined : depth + 1;
    if (ROW_KEYS.includes(key))
      return isArray(value)
        ? value.map((row) => copy(row, below ?? 0))
        : copy(value, below ?? 0);
    if (key === 'properties')
      return Object.fromEntries(
        Object.entries(value as Schema).map(([name, field]) => [
          name,
          copyPiece(field, below),
        ]),
      );
    return IF_KEYS.includes(key) ? copy(value, depth) : value;
  };
  const copy = (value: unknown, depth: number | undefined): unknown =>
    isObject(value)
      ? Object.fromEntries(
          Object.entries(value)
            .filter(
              ([key]) =>
                key !== '$defs' &&
                !(depth !== undefined && IF_KEYS.includes(key)),
            )
            .map(([key, each]) => [key, copyKey(key, each, depth, value)]),
        )
      : value;
  const copied = copy(schema, undefined) as Schema;
  return isReadable
    ? { schema: { ...copied, $defs: definitions }, isWhole }
    : undefined;
}
