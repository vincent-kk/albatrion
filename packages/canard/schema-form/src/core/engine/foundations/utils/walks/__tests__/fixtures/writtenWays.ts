/**
 * The orders of an address by writing out every way with the conditions at each step, kept apart from the walks they judge: this
 * file imports nothing. A form is a schema whose definitions lead to no circle.
 */
export interface Schema {
  readonly $ref?: string;
  readonly title?: string;
  /** `{active: './a === 1'}` closes a declaration with everything beside and below it; `discriminator` names the tag of its branches. */
  readonly controls?: { readonly active?: string; readonly discriminator?: string };
  readonly properties?: Readonly<Record<string, Schema>>;
  readonly const?: number;
  /** `{properties: {a: {const: 1}}}` chooses between `then` and `else`. */
  readonly if?: Schema;
  readonly then?: Schema;
  readonly else?: Schema;
  readonly allOf?: readonly Schema[];
  readonly oneOf?: readonly Schema[];
  readonly anyOf?: readonly Schema[];
  readonly $defs?: Readonly<Record<string, Schema>>;
}
/** What the fields hold that the conditions of one address read. */
export type Values = Readonly<Record<string, number>>;

/** How a declaration comes to an address. */
export interface Way {
  /** Its authored address. */
  readonly node: string;
  readonly rank: readonly number[];
  /** References followed at each level of pieces and properties, the outermost first. */
  readonly hops: readonly number[];
}
/** A way with the place at which it is met: a declaration, what it refers to, its pieces. */
interface WrittenWay extends Way {
  readonly met: number;
}

const compare = (left: readonly number[], right: readonly number[]): number => {
  for (let at = 0; at < Math.min(left.length, right.length); at++)
    if (left[at] !== right[at]) return left[at] - right[at];
  return left.length - right.length;
};
/** A property stands at one place among its siblings wherever it is written. */
const align = (rank: readonly number[]) =>
  rank.map((step, at) => (at % 2 === 1 && rank[at - 1] === 0 ? 0 : step));

/** Which of two ways comes first in each order. */
const ORDERS = {
  /** Of two at one rank the one with fewer references replaces the settings of the other. */
  settings: (left: WrittenWay, right: WrittenWay) =>
    compare(align(left.rank), align(right.rank)) || compare(right.hops, left.hops),
  /** Of two at one rank the one that is met first. */
  authored: (left: WrittenWay, right: WrittenWay) =>
    compare(left.rank, right.rank) || left.met - right.met,
  /** Of two at one rank the names of the one with more references. */
  names: (left: WrittenWay, right: WrittenWay) =>
    compare(left.rank, right.rank) || compare(right.hops, left.hops),
};
export type OrderName = keyof typeof ORDERS;

export const readSchema = (form: Schema, address: string): Schema =>
  address
    .split('/')
    .slice(1)
    .reduce<unknown>((value, key) => (value as Record<string, unknown>)[key], form) as Schema;

/** Tell whether a declaration applies with everything its references lead to. */
export function isOpen(form: Schema, address: string, values: Values): boolean {
  const { controls, $ref } = readSchema(form, address);
  if (controls?.active !== undefined) {
    const [name, value] = controls.active.slice(2).split(' === ');
    if (values[name] !== Number(value)) return false;
  }
  return $ref === undefined || isOpen(form, $ref, values);
}

/** Write out every open way from some declarations of an address, in the order in which they are met. */
function writeWays(form: Schema, starts: readonly Way[], values: Values) {
  const ways: WrittenWay[] = [];
  const visit = (way: Way) => {
    const { node, rank, hops } = way;
    const schema = readSchema(form, node);
    ways.push({ ...way, met: ways.length });
    if (schema.$ref)
      visit({ node: schema.$ref, rank, hops: [...hops.slice(0, -1), hops[hops.length - 1] + 1] });
    const enter = (at: string, keyword: number, index: number) => {
      const piece = `${node}/${at}`;
      if (isOpen(form, piece, values))
        visit({ node: piece, rank: [...rank, keyword, index], hops: [...hops, 0] });
    };
    schema.allOf?.forEach((_, index) => enter(`allOf/${index}`, 1, index));
    if (schema.if) {
      const [[name, { const: value }]] = Object.entries(schema.if.properties!);
      const chosen = values[name] === value ? 'then' : 'else';
      if (schema[chosen]) enter(chosen, 2, chosen === 'then' ? 0 : 1);
    }
    const tag = schema.controls?.discriminator;
    for (const [keyword, step] of [['oneOf', 3], ['anyOf', 4]] as const)
      schema[keyword]?.forEach(({ properties }, index) => {
        const value = tag === undefined ? undefined : properties?.[tag]?.const;
        if (value === undefined || value === values[tag!]) enter(`${keyword}/${index}`, step, index);
      });
  };
  starts.forEach(visit);
  return ways;
}

/**
 * Tell an order of an address, each declaration once: at its last way for the settings, at its first way for the others.
 * @param form - The form.
 * @param fields - The names that lead from the root to the address.
 * @param values - What the conditions read. Every condition reads them, at whatever address it stands.
 * @param name - Which order.
 */
export function orderWritten(
  form: Schema,
  fields: readonly string[],
  values: Values,
  name: OrderName,
): { ways: number; order: Way[] } {
  let ways = writeWays(form, [{ node: '#', rank: [], hops: [0] }], values);
  for (const field of fields) {
    const given = ways
      .slice()
      .sort((left, right) => compare(left.rank, right.rank) || left.met - right.met)
      .flatMap(({ node, rank, hops }) => {
        const names = Object.keys(readSchema(form, node).properties ?? {});
        const below = `${node}/properties/${field}`;
        return names.includes(field) && isOpen(form, below, values)
          ? [{ node: below, rank: [...rank, 0, names.indexOf(field)], hops: [...hops, 0] }]
          : [];
      });
    ways = writeWays(form, given, values);
  }
  const ordered = ways.slice().sort(ORDERS[name]);
  const nodes = ordered.map(({ node }) => node);
  const isKept = ({ node }: Way, at: number) =>
    (name === 'settings' ? nodes.lastIndexOf(node) : nodes.indexOf(node)) === at;
  return {
    ways: ways.length,
    order: ordered.filter(isKept).map(({ node, rank, hops }) => ({ node, rank, hops })),
  };
}
