import type { ModelValue } from '../../../../types/modelData';
import type { FieldReading } from '../../../../types/solvedState';
import type { FieldSource } from '../../../../types/sourceState';

/** Sparse local channels that cannot be recovered from the published value. */
export interface PublicationField {
  /** Native value and position alias when the published output alone is insufficient. */
  readonly local?: { readonly value: ModelValue; readonly localOutput: ModelValue };
  /** Native types that must replace the preceding row's reference at sealing. */
  native?: { readonly slot: FieldSource['slot']; readonly types: FieldReading['types'] };
  /** Exceptions owned by this child's native assembly. */
  readonly children?: Map<string, PublicationField>;
}
