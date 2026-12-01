import type { Schema } from '../../types';

/** One kind's field declaration and representative source and fill values. */
interface FieldCase {
  /** The field's base declaration, with an explicit or inferred kind. */
  schema: Schema;
  /** Declared type to intersect into the focus when the narrowing gate is on. */
  narrowedType?: NonNullable<Schema['type']>;
  /** Native member, or an admitted container with native children. */
  accepted: unknown;
  /** A convertible scalar or an admitted container with a convertible child. */
  convertible: unknown;
  /** A scalar outside the accepted kinds and conversion table. */
  rejectedScalar: unknown;
  /** A container outside the accepted kinds. */
  rejectedContainer: unknown;
  /** The value supplied by a default, formula or injection. */
  fill: unknown;
}

/** Kind witnesses ordered for the generator's seed grid. */
export const fieldCases: readonly FieldCase[] = [
  {
    schema: { type: 'number' },
    accepted: 2,
    convertible: '2',
    rejectedScalar: 'bad',
    rejectedContainer: {},
    fill: 7,
  },
  {
    schema: { type: 'integer' },
    accepted: 2.5,
    convertible: '2.5',
    rejectedScalar: 'bad',
    rejectedContainer: [],
    fill: 7.5,
  },
  {
    schema: { type: 'string' },
    accepted: 'text',
    convertible: 2,
    rejectedScalar: NaN,
    rejectedContainer: {},
    fill: 'filled',
  },
  {
    schema: { type: ['string', 'number'] },
    narrowedType: 'number',
    accepted: 'word',
    convertible: true,
    rejectedScalar: NaN,
    rejectedContainer: [],
    fill: 7,
  },
  {
    schema: {
      type: 'object',
      properties: { keep: { type: 'number' }, fill: { type: 'number' } },
    },
    accepted: { keep: 2, fill: 3 },
    convertible: { keep: '2', fill: 'bad' },
    rejectedScalar: 'bad',
    rejectedContainer: [],
    fill: { keep: 7, fill: 8 },
  },
  {
    schema: { type: 'array', items: { type: 'number' } },
    accepted: [2, 3],
    convertible: ['2', 'bad'],
    rejectedScalar: 'bad',
    rejectedContainer: { 0: 2 },
    fill: [7, 8, 9],
  },
  {
    schema: {
      type: 'array',
      prefixItems: [{ type: 'string' }, { type: 'number' }],
    },
    accepted: ['left', 2],
    convertible: [2, '3'],
    rejectedScalar: 'bad',
    rejectedContainer: { 0: 'left' },
    fill: ['filled', 7],
  },
  {
    schema: { type: 'number', nullable: true },
    narrowedType: 'number',
    accepted: 2,
    convertible: '2',
    rejectedScalar: 'bad',
    rejectedContainer: {},
    fill: 7,
  },
];

/** A property whose constant supplies the string kind without an authored type. */
export const inferredFieldCase: FieldCase = {
  schema: { const: 'word' },
  accepted: 'word',
  convertible: 2,
  rejectedScalar: NaN,
  rejectedContainer: {},
  fill: 'word',
};
