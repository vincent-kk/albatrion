import { isArray } from '@winglet/common-utils/filter';

type Schema = Record<string, unknown>;

/** Reads an address that begins at the row itself, as `./kind` or `.` do and `../../on` or `/on` do not. */
const ROW_READ = /(^|[^./\w)\]])\.(\/|$|[^./\w])/;
const PIECE_LISTS: readonly string[] = ['allOf', 'oneOf', 'anyOf'];
const ROW_KEYS: readonly string[] = ['items', 'prefixItems', 'additionalItems'];
const IF_KEYS: readonly string[] = ['if', 'then', 'else'];

const isObject = (value: unknown): value is Schema =>
  typeof value === 'object' && value !== null && !isArray(value);
const readControls = ({ controls }: Schema): Schema =>
  isObject(controls) ? controls : {};
const switchOff = (piece: Schema): Schema => ({
  ...piece,
  controls: { ...readControls(piece), active: false },
});
/** A condition beside a `$ref` and one of the definition it names choose a piece alike. */
const asksRow = (piece: Schema, authored: Schema): boolean => {
  if (ROW_READ.test(String(readControls(piece).active ?? ''))) return true;
  const target = authored[String(piece.$ref ?? '').replace('#/$defs/', '')];
  return isObject(target) && target !== piece && asksRow(target, authored);
};

/**
 * Write a schema again without any piece that a value of a row chooses: a row of the result shows what holds for every row of
 * the schema. A definition that a row uses becomes one of its own, so that its other uses keep their pieces.
 * @param schema - An authored schema whose references name definitions of `$defs`.
 * @returns The schema, or undefined where a reference names something else.
 */
export function switchOffRowPieces(schema: Schema): Schema | undefined {
  const authored = isObject(schema.$defs) ? schema.$defs : {};
  const definitions: Schema = {};
  let isReadable = true;
  const refer = (reference: string, isRow: boolean): string => {
    const name = /^#\/\$defs\/([^/]+)$/.exec(reference)?.[1];
    if (name === undefined || !(name in authored)) {
      isReadable = false;
      return reference;
    }
    const own = isRow ? `${name} of a row` : name;
    if (!(own in definitions)) {
      definitions[own] = undefined;
      definitions[own] = copy(authored[name], isRow);
    }
    return `#/$defs/${own}`;
  };
  const copyPiece = (value: unknown, isRow: boolean, isTagged: boolean) => {
    const piece = copy(value, isRow);
    if (!isRow || !isObject(piece)) return piece;
    return isTagged || asksRow(value as Schema, authored) ? switchOff(piece) : piece;
  };
  const copyKey = (key: string, value: unknown, isRow: boolean, host: Schema) => {
    if (key === '$ref') return refer(String(value), isRow);
    if (PIECE_LISTS.includes(key)) {
      const isTagged = key !== 'allOf' && 'discriminator' in readControls(host);
      return (value as unknown[]).map((piece) =>
        copyPiece(piece, isRow, isTagged),
      );
    }
    if (ROW_KEYS.includes(key))
      return isArray(value)
        ? value.map((row) => copy(row, true))
        : copy(value, true);
    if (key === 'properties')
      return Object.fromEntries(
        Object.entries(value as Schema).map(([name, field]) => [
          name,
          copy(field, false),
        ]),
      );
    return IF_KEYS.includes(key) ? copy(value, isRow) : value;
  };
  const copy = (value: unknown, isRow: boolean): unknown =>
    isObject(value)
      ? Object.fromEntries(
          Object.entries(value)
            .filter(
              ([key]) => key !== '$defs' && !(isRow && IF_KEYS.includes(key)),
            )
            .map(([key, each]) => [key, copyKey(key, each, isRow, value)]),
        )
      : value;
  const copied = copy(schema, false) as Schema;
  return isReadable ? { ...copied, $defs: definitions } : undefined;
}
