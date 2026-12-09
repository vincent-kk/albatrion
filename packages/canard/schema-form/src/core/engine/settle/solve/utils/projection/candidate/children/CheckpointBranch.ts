import type { BlueprintNode } from '../../../../../../blueprint';
import type { ChildFrontier } from '../../discovery/childFrontier';
import type { CandidateChildBindings } from './candidateBranch';
import type { DeclarationBinding } from '../../../selection/declarationBinding';

/** Branch coordinate choices that are discarded when their consumed binding facts change. */
export interface CheckpointBranch {
  /** Blueprint layouts contributing child bindings in authored fold order. */
  readonly layouts: readonly {
    readonly template: BlueprintNode;
    readonly isLive: boolean;
    readonly declarations: readonly DeclarationBinding[];
  }[];
  /** Strategy, admitted length and binding capacity of the initial projection. */
  readonly shape: CandidateChildBindings['shape'];
  /** Object property requirements consumed by the grouped child bindings. */
  readonly requiredNames: CandidateChildBindings['owner']['requiredNames'];
  /** Referring recursive holders already crossed before opening its children. */
  readonly ancestors: ReadonlySet<string>;
  /** Ordered positions whose complete projection must be renewed after a register edit. */
  readonly replayChildren: ReadonlySet<number>;
  /** Channels discovered during the existing child grouping. */
  readonly frontier: ChildFrontier;
  /** Whether any working source or supplier prevents an earlier range from being replayed. */
  readonly hasTransientInputs: boolean;
}
