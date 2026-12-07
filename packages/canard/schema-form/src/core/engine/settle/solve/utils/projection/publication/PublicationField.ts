import type { ModelValue } from '../../../../types/modelData';

/** Sparse local channels that cannot be recovered from the published value. */
export interface PublicationField {
  /** Native value and position alias when the published output alone is insufficient. */
  readonly local?: { readonly value: ModelValue; readonly localOutput: ModelValue };
  /** Fresh reference actually installed by an array's empty-position projection. */
  position?: ModelValue;
  /** Exceptions owned by this child's native assembly. */
  readonly children?: Map<string, PublicationField>;
}
