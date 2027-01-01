/** A JSON type as a schema names it. */
export type TypeName = 'object' | 'array' | 'number' | 'integer' | 'string' | 'boolean' | 'null';

/** One field whose types conditions narrow. */
export interface NarrowedForm {
  /** What the field writes beside its pieces: children without a type, a literal, or nothing. */
  readonly base: Readonly<Record<string, unknown>>;
  /** The types of the branches of an `oneOf` that always applies, where the field has one. */
  readonly alternatives?: readonly TypeName[];
  /** The pieces in the order in which they are written. Each applies while the switch of its position is on. */
  readonly pieces: readonly (readonly TypeName[])[];
  /** What the pieces state instead of a type, by position: an `enum` gives the node a kind and restricts no type. */
  readonly literals: Readonly<Record<number, readonly unknown[]>>;
  /** Whether a piece of an object or a list gives it children. */
  readonly givesChildren: boolean;
  /** What the form holds for the field. */
  readonly value: unknown;
}

/** Where a form has the field: each has its own way from the schema to the node. */
export const POSITIONS = ['property', 'reference', 'row', 'pair', 'recursion'] as const;

/** One of them. */
export type Position = (typeof POSITIONS)[number];

const NUMBER = { type: 'number' };
const NAMES = { properties: { x: NUMBER } };
const ROWS = { items: NUMBER };
const TYPES: readonly TypeName[] = ['object', 'array', 'number', 'integer', 'string', 'boolean', 'null'];
const BASES = [{}, {}, NAMES, ROWS, { ...NAMES, ...ROWS }, { properties: {}, ...ROWS }, { const: null }, { enum: [null] }];
const VALUES = [{ x: 1 }, [4], 4, 's', true, null, undefined];

/**
 * Draw a form.
 * @param random - Gives the next number from 0 up to 1.
 */
export const drawNarrowedForm = (random: () => number): NarrowedForm => {
  const pick = <Item>(items: readonly Item[]): Item => items[Math.floor(random() * items.length)];
  const drawTypes = (): readonly TypeName[] => {
    const count = pick([1, 1, 2, 2, 3]);
    const types = TYPES.map((name) => [random(), name] as const).sort(([left], [right]) => left - right).slice(0, count).map(([, name]) => name);
    // A list that names a number names no integer beside it.
    return types.includes('number') ? types.filter((name) => name !== 'integer') : types;
  };
  const base = pick(BASES);
  const hasAlternatives = Object.keys(base).length === 0 && random() < 0.3;
  const pieces = Array.from({ length: pick([1, 2, 2, 3]) }, drawTypes);
  const isLiteral = pieces.length > 1 && random() < 0.25;
  return {
    base,
    alternatives: hasAlternatives ? pick([['number', 'boolean'], ['string', 'null'], ['object', 'number']] as const) : undefined,
    pieces,
    literals: isLiteral ? { 0: pick([[5], ['s'], [true]]) } : {},
    givesChildren: random() < 0.5,
    value: pick(VALUES),
  };
};

/** Write the schema of the field. */
const writeField = ({ base, alternatives, pieces, literals, givesChildren }: NarrowedForm) => ({
  ...base,
  ...(alternatives && { oneOf: alternatives.map((type) => ({ type })) }),
  allOf: pieces.map((type, index) => ({
    ...(literals[index] ? { enum: literals[index] } : { type }),
    ...(givesChildren && !literals[index] && type.includes('object') ? NAMES : {}),
    ...(givesChildren && !literals[index] && type.includes('array') ? ROWS : {}),
    controls: { active: `(@).on${index} === true` },
  })),
});

/**
 * Write the whole form with the field at one position.
 * @returns The schema, the data and the path of the field.
 */
export const placeField = (form: NarrowedForm, position: Position) => {
  const field = writeField(form);
  const { value } = form;
  switch (position) {
    case 'property':
      return { schema: { type: 'object', properties: { p: field } }, data: { p: value }, path: '/p' };
    case 'reference':
      return { schema: { type: 'object', properties: { p: { $ref: '#/$defs/field' } }, $defs: { field } }, data: { p: value }, path: '/p' };
    case 'row':
      return { schema: { type: 'object', properties: { list: { type: 'array', items: field } } }, data: { list: [value] }, path: '/list/0' };
    case 'pair':
      return { schema: { type: 'object', properties: { list: { type: 'array', prefixItems: [field] } } }, data: { list: [value] }, path: '/list/0' };
    case 'recursion': {
      const tree = { type: 'object', properties: { p: field, next: { type: 'array', items: { $ref: '#/$defs/tree' } } } };
      return { schema: { $ref: '#/$defs/tree', $defs: { tree } }, data: { next: [{ p: value }] }, path: '/next/0/p' };
    }
  }
};
