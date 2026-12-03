import type { ModelValue } from '../../../../types/modelData';
import type { FieldSource } from '../../../../types/sourceState';

/** The selected value channels with child storage bindings resolved. */
export type SourceReading =
  | { readonly kind: 'value'; readonly value: ModelValue }
  | { readonly kind: 'array'; readonly positions: readonly SourceReading[] }
  | {
      readonly kind: 'object';
      readonly source: NonNullable<FieldSource['object']>;
      readonly properties: readonly (readonly [string, SourceReading])[];
    };

/** Ordered layout variants observed for each source in one fixed store. */
export type SourceReadingIndex = WeakMap<
  FieldSource,
  {
    readonly variants: Map<string, BoundSourceReading>;
  }
>;

/** A reading and whether its descendant bindings can be reused in this layout. */
export interface BoundSourceReading {
  /** Source payload or resolved child channels. */
  readonly reading: SourceReading;
  /** False while a named layout's deferred children can still become available. */
  readonly isStable: boolean;
}
