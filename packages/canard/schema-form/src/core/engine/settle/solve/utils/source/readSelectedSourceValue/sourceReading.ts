import type { ModelValue } from '../../../../types/modelData';
import type { FieldSource } from '../../../../types/sourceState';

/** The selected value channels with child storage bindings resolved. */
export type SourceReading =
  | {
      /** Shared source with no container reconstruction. */
      readonly kind: 'value';
      /** Source value shared directly with every reader of this binding. */
      readonly value: ModelValue;
    }
  | {
      /** Split array reconstructed from its bound positions. */
      readonly kind: 'array';
      /** Resolved readings for the raw length, including missing positions. */
      readonly positions: readonly SourceReading[];
    }
  | {
      /** Split object reconstructed from extras and bound properties. */
      readonly kind: 'object';
      /** Extra keys owned by the installed object itself. */
      readonly source: NonNullable<FieldSource['object']>;
      /** Declared child channels appended in storage order. */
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
