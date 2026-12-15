/**
 * The static input of the propagation engine, built once per blueprint by `describeBlueprint`.
 * Every object is frozen and is its own identity. Member names are input vocabulary: prefix-less adjectives.
 * @module
 */
import type { ContributionInput } from './contributionInput';
import type { GateInput } from './gateInput';
import type { EdgeInput } from './layoutInput';

export type { ContributionInput } from './contributionInput';
export type { ExpressionInput, HostInput, ReadInput } from './expressionInput';
export type { FlagsInput, InactiveValueInput } from './fieldFacetsInput';
export type { GateConditionInput, GateInput } from './gateInput';
export type { Kind, KindsInput } from './kindInput';
export type { EdgeInput, LayoutInput, ShapeInput, StoredLayoutInput } from './layoutInput';

/** The whole static input. */
export interface FormInput {
  /** The root edge. */
  readonly root: EdgeInput;
  /**
   * Compare two contributions in the model's total order across edges. Pure.
   * @param left - A contribution of this input
   * @param right - A contribution of this input
   * @returns Negative when `left` is authored first, positive when `right` is, 0 for one contribution
   */
  compareContributions(left: ContributionInput, right: ContributionInput): number;
}

/** What the mount supplies beside the input. */
export interface MountServices {
  /** Initial data, already copied. */
  readonly initialData: unknown;
  /** Initial form context when `readContext` is not supplied. */
  readonly context?: unknown;
  /** Read the runtime's current context once when the form is allocated. */
  readContext?(): unknown;
  /**
   * Decide a validator-backed condition. A throw is reported as a guard failure.
   * @param gate - A gate whose condition is `guarded`
   * @param value - With `names`, an object of the present named child inputs (empty for an inactive host).
   * Without names, the single host input. A whole-host guard selecting its host's type reads the stored host view.
   * Otherwise an exact type-selecting read uses the live target's admitted source, and other reads use solved output.
   * @returns True selects the non-negated branch and false the negated branch. Undefined, a throw, or an absent
   * guard service selects neither.
   */
  guard?(gate: GateInput, value: unknown): boolean | undefined;
}
