import type { FieldReading } from '../../../../types/solvedState';
import type { ProjectedField } from '../../../types/projectedField';

/** An assembled occurrence with data-only observations and no working projection getters. */
export interface PublicationField {
  readonly types: ProjectedField['types'];
  readonly live?: {
    readonly facts: Extract<ProjectedField, { isLive: true }>;
    readonly localOutput: FieldReading['localOutput'];
    readonly kept: FieldReading | undefined;
    readonly children: ReadonlyMap<string, PublicationField> | undefined;
  };
}
