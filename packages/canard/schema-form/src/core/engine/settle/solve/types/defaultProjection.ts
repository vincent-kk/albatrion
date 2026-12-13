import type { ProjectedField } from './projectedField';

/** Raw inputs for the lazy source read of a protected default fill. */
export interface DefaultRawSource {
  /** The stored input at this address, retaining opaque leaves by reference. */
  readonly held: ProjectedField['held'];
  /** Named stored children when the field has a child layout, in its solved order. */
  readonly children?: readonly (readonly [string, DefaultRawSource])[];
}

/** Facts of one default-capable occurrence, or an ancestor carrying its load portions. */
export interface DefaultProjection
  extends Pick<
    ProjectedField,
    | 'pointer'
    | 'template'
    | 'types'
    | 'raw'
    | 'isLive'
    | 'isMisfit'
    | 'strategy'
    | 'defaultChoice'
  > {
  /** Bound address and stable slot of this occurrence. */
  readonly source: Pick<ProjectedField['source'], 'slot' | 'path'>;
  /** Whether a bound declaration can supply a defined default here. */
  readonly hasPotentialDefault: boolean;
  /** Whether the selected derived declaration supplies a value. */
  readonly hasSelectedFormula: boolean;
  /** Source facts for a selected default under the current load scope. */
  readonly rawSource?: DefaultRawSource;
  /** Descendant default branches in the same layout order as the full projection. */
  readonly children: readonly DefaultProjection[];
}
