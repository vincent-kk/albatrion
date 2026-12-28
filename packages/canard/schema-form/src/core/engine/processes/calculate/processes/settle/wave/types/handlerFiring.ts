import type { InjectionRule } from '../../../../structures/state/types/injectionState';
import type { ReactionPath } from '../../../../structures/state/types/reactionPath';

/** A handler that observes a new value in the open wave. */
export interface HandlerFiring {
  /** The field that runs the handler. */
  readonly owner: number;
  /** The declaration selected for the field. */
  readonly rule: InjectionRule;
  /** The rank of the declaration from the root of the form. */
  readonly rank: readonly number[];
  /** The address of the field as the wave starts. */
  readonly path: ReactionPath;
}
