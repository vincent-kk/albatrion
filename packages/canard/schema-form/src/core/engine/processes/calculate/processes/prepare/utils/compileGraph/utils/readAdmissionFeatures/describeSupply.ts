import type { ContributionInput } from '../../../../../../structures/contract/types/graphInput';
import { isAlternative } from '../../../../../../structures/contract/utils/declarations/isAlternative';

/**
 * Describe what a declaration supplies to the layout of its address: which one it is, whether it stands without a condition and
 * whether it comes from an alternative nothing chooses. Declarations without a condition have to agree on a type where others
 * part into several bindings. The role tells a bare reference from its target, which can have one address where they share a
 * template. Two that come out the same differ only in the way that brings them.
 * @param contribution - A declaration of an address.
 */
export const describeSupply = (contribution: ContributionInput): string =>
  [
    contribution.schemaPath,
    contribution.role,
    contribution.gates.length > 0,
    contribution.admissionOnly === true,
    contribution.isUnstatedTag === true,
    isAlternative(contribution),
  ].join(' ');
