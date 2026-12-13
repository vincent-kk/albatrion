import type { ChildFrontier } from '../discovery/childFrontier';
import type { FieldPath } from '../../../../types/address';
import type { ProjectedField } from '../../../types/projectedField';
import type { ChildContribution } from './projectionRecipe';

/** Ordered child coordinates consumed by assembly and reached contribution repair. */
export interface OrderedContributions {
  /** Number of child positions at this observation. */
  readonly length: number;
  /** Resolve a typed position when the range already owns its ordered coordinates. */
  findOrdinal?(token: FieldPath[number]): number | undefined;
  /** Test whether any child provides the specified discovery channel. */
  has(frontier: ChildFrontier): boolean;
  /** Read one contribution at its authored ordinal. */
  at(ordinal: number): ChildContribution | undefined;
  /** Batch reached positions in projector order before sealing the contribution version. */
  patching(changes: readonly (readonly [number, ChildContribution])[]): OrderedContributions;
  /** Replace the whole order after grouping changes membership. */
  rebinding(children: readonly ChildContribution[]): OrderedContributions;
  /** Enumerate the ordered children that supply a given channel. */
  fields(frontier?: ChildFrontier): IterableIterator<ProjectedField>;
  /** Enumerate the ordered routes and children that supply a given channel. */
  entries(frontier?: ChildFrontier): IterableIterator<ChildContribution>;
}
