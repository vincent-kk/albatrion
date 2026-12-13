import type { BlueprintChildEntry, BlueprintNode } from '../../../../../../blueprint';
import type { ModelValue } from '../../../../../types/modelData';
import type { ModelObject } from '../../../../types/modelObject';
import type { LoadProtection } from '../../../../../types/sourceState';
import type { BoundDeclaration } from '../../../../types/boundDeclaration';
import type { ProjectionParent } from '../../../../types/projectionParent';
import type { PageContributions } from '../../recipes/PageContributions';
import type { ChildRoute } from '../../recipes/projectionRecipe';

/** Values from an owning occurrence that the grouping of its child routes consumes. */
export interface CandidateChildBindings {
  readonly layouts: readonly {
    readonly template: BlueprintNode;
    readonly isLive: boolean;
    readonly declarations: readonly BoundDeclaration[];
  }[];
  readonly owner: Omit<ProjectionParent, 'isLive' | 'declarations' | 'sources'>;
  readonly shape: {
    readonly template: number;
    readonly isObjectBranch: boolean;
    readonly isArrayBranch: boolean;
    readonly boundLength: number;
    readonly requestedLength: number;
    readonly opening?: { readonly value: ModelValue };
  };
}

/** The ordered child contributions that belong to a closed candidate. */
export interface CandidateBranch extends CandidateChildBindings {
  readonly contributions: PageContributions;
  /** Open the ordered binding at a previously occupied child position. */
  readonly routeAt: (ordinal: number) => ChildRoute | undefined;
  /** Ordered property definitions for an unchanged named assembly. */
  readonly objectEntries: readonly BlueprintChildEntry[];
  readonly load?: LoadProtection;
  readonly object: ModelObject | undefined;
  readonly array: readonly ModelValue[] | undefined;
  readonly usesInstalledSources: boolean;
  /** Resolve a dirty typed token to its position without visiting its siblings. */
  readonly ordinals: Pick<ReadonlyMap<string | number, number>, 'get'>;
}
