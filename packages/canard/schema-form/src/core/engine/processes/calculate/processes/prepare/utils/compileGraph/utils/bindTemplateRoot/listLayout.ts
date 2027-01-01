import type { EdgeInput } from '../../../../../../structures/contract/types/graphInput';
import { nameContribution } from '../../../../../../structures/contract/utils/declarations/nameContribution';

/** List the declarations of an edge in the order in which they lay out the fields. */
export const listLayout = (edge: EdgeInput): readonly string[] =>
  edge.contributions
    .slice()
    .sort((left, right) => edge.readLayoutPlace(left) - edge.readLayoutPlace(right))
    .map(nameContribution);
