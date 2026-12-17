import type {
  BlueprintNode,
  PropertyDeclaration,
} from '../../../../../../structures/blueprint';
import type { ContributionInput } from '../../../../structures/contract/types/formInput';

/** The authored facts behind one contribution, kept beside the contract for the product functions. */
export interface ContributionSource {
  /** The declaration as the merge reads it: the authored one, or a control or element bound to the child. */
  readonly declaration: PropertyDeclaration;
  /** The template whose behavior rows the contribution's kinds select from. */
  readonly node: BlueprintNode;
}

/** Authored facts by contribution; filled by `describeBlueprint`, read by `readDeclarationIds`, `readRow` and `describeSchema`. */
export const contributionSources = new WeakMap<
  ContributionInput,
  ContributionSource
>();
