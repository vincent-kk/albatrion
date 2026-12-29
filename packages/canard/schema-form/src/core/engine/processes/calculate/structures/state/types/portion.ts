import type { ModelValue } from '../../contract/types/modelData';

/** What the place of a row holds: the value of its list and the value of a field are two things. */
export interface PortionRow {
  /** What the list shows there itself. */
  readonly own: unknown;
  /** What the field there holds, also one that does not show or that no declaration offers any more. */
  readonly field: Portion;
  /** What a reset gives the row. */
  readonly original: ModelValue;
}

/**
 * What one address of a moving row holds, with everything below it. A field's value and a key of the object at the same
 * name are two things, which a plain value could not tell apart.
 */
export type Portion =
  | {
      /** A value without fields below it, also one that the type of its place does not accept. */
      readonly kind: 'whole';
      /** The value; undefined when the address holds nothing. */
      readonly value: unknown;
    }
  | {
      /** The rows of an array. */
      readonly kind: 'rows';
      /** The rows in order. */
      readonly rows: readonly PortionRow[];
    }
  | {
      /** An object. */
      readonly kind: 'object';
      /** The keys the object owns itself, a record of `ownRecords`; undefined when it has no source. */
      readonly own: Readonly<Record<string, unknown>> | undefined;
      /** The originals of its fields by name. */
      readonly fields: ReadonlyMap<string, Portion>;
    };
