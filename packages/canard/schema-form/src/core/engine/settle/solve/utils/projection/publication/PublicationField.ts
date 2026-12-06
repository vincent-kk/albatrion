import type { InstanceId } from '../../../../types/address';
import type { ModelValue } from '../../../../types/modelData';
import type { FieldReading } from '../../../../types/solvedState';
import type { FieldSource } from '../../../../types/sourceState';

/** Sparse local channels that cannot be recovered from the published value. */
export interface PublicationField {
  /** Native value and position alias when the published output alone is insufficient. */
  readonly local?: { readonly value: ModelValue; readonly localOutput: ModelValue };
  /** Fresh reference actually installed by an array's empty-position projection. */
  position?: ModelValue;
  /** Native references that must replace the preceding row's references at sealing. */
  native?: {
    readonly instance: InstanceId;
    readonly slot: FieldSource['slot'];
    readonly types: FieldReading['types'];
    readonly rank: FieldReading['rank'];
    readonly canKeepReading?: { readonly output: ModelValue };
  };
  /** Exceptions owned by this child's native assembly. */
  readonly children?: Map<string, PublicationField>;
}
