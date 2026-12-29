/** The part of a schema that the judged forms use. */
export interface WrittenSchema {
  readonly $ref?: string;
  readonly controls?: {
    readonly active?: string | boolean;
    readonly derived?: string;
  };
  readonly properties?: Readonly<Record<string, WrittenSchema>>;
  readonly items?: WrittenSchema;
  readonly prefixItems?: readonly WrittenSchema[];
  readonly allOf?: readonly WrittenSchema[];
  readonly $defs?: Readonly<Record<string, WrittenSchema>>;
}

/** The value of a form. */
type RootValue = Readonly<Record<string, unknown>>;

/** One place at which a formula stands once every definition is written out where it is used. */
interface Occurrence {
  /** The address of the field and that of the formula (`nameClause`). */
  readonly clause: string;
  readonly rank: readonly number[];
}

/** Where a walk through the written-out schema stands. */
interface Position {
  readonly schema: WrittenSchema;
  readonly schemaPath: string;
  readonly path: string;
  readonly rank: readonly number[];
  readonly value: unknown;
}

/** Name a clause by the address of the field and that of the formula. */
export const nameClause = (path: string, schemaPath: string): string =>
  path + ' ' + schemaPath;

/**
 * Put failures in the order the declarations are written, by the contract alone: the rank of the last open place of the
 * formula, then the address. It borrows nothing from the engine it judges.
 * @param form - The schema. Its conditions compare a field of the root with a number, or are literals.
 * @param root - The value of the form.
 * @param clauses - The failures (`nameClause`).
 */
export function orderByRule(
  form: WrittenSchema,
  root: RootValue,
  clauses: readonly string[],
): string[] {
  const ranks = new Map<string, readonly number[]>();
  const start = { schema: form, schemaPath: '#', path: '', rank: [], value: root };
  for (const { clause, rank } of listOpen(form, root, start)) {
    const known = ranks.get(clause);
    if (!known || compareRanks(rank, known) > 0) ranks.set(clause, rank);
  }
  const readRank = (clause: string) => {
    const rank = ranks.get(clause);
    if (!rank) throw new Error('No open place of ' + clause);
    return rank;
  };
  return [...clauses].sort(
    (left, right) =>
      compareRanks(readRank(left), readRank(right)) || (left < right ? -1 : 1),
  );
}

/** Walk every open declaration. The target of a reference stands where the reference does. */
function listOpen(form: WrittenSchema, root: RootValue, at: Position): Occurrence[] {
  const { schema, schemaPath, path, rank, value } = at;
  if (value === null || !isOpen(schema.controls?.active, root)) return [];
  const walk = (next: Partial<Position>) => listOpen(form, root, { ...at, ...next });
  const found: Occurrence[] = [];
  if (schema.$ref) {
    const name = schema.$ref.split('/').at(-1)!;
    found.push(...walk({ schema: form.$defs![name], schemaPath: schema.$ref }));
  }
  if (schema.controls?.derived)
    found.push({ clause: nameClause(path, schemaPath + '/controls/derived'), rank });
  if (value !== undefined)
    Object.entries(schema.properties ?? {}).forEach(([name, child], index) =>
      found.push(
        ...walk({
          schema: child,
          schemaPath: schemaPath + '/properties/' + name,
          path: path + '/' + name,
          rank: [...rank, 0, index],
          value: (value as RootValue)[name],
        }),
      ),
    );
  if (Array.isArray(value))
    value.forEach((row, index) => {
      const fixed = schema.prefixItems?.[index];
      const child = fixed ?? schema.items;
      if (!child) return;
      found.push(
        ...walk({
          schema: child,
          schemaPath: schemaPath + (fixed ? '/prefixItems/' + index : '/items'),
          path: path + '/' + index,
          rank: [...rank, 0, fixed ? index : 0],
          value: row,
        }),
      );
    });
  schema.allOf?.forEach((piece, index) =>
    found.push(
      ...walk({
        schema: piece,
        schemaPath: schemaPath + '/allOf/' + index,
        rank: [...rank, 1, index],
      }),
    ),
  );
  return found;
}

/** Decide a condition of the judged forms. */
function isOpen(active: string | boolean | undefined, root: RootValue): boolean {
  if (typeof active !== 'string') return active !== false;
  const [, name, sign, number] = /^\.?\/(\w+) (===|!==) (\d+)$/.exec(active)!;
  return (root[name] === Number(number)) === (sign === '===');
}

/** Compare two ranks step by step, the shorter one first. */
function compareRanks(left: readonly number[], right: readonly number[]): number {
  const at = left.findIndex((step, index) => step !== right[index]);
  if (at < 0) return left.length - right.length;
  return at < right.length ? left[at] - right[at] : 1;
}
