import type {
  ContributionInput,
  EdgeInput,
} from '../../../../../structures/contract/types/graphInput';
import { REFUSAL_TWO_CONTAINERS } from '../../../constants/compileRefusal';
import { CONDITION_LITERAL_KEY } from '../../../constants/gateCondition';
import { createOptionReader } from './readContainerFeature/createOptionReader';
import { readOfferedKinds } from './readOfferedKinds';

/**
 * Name the refusal of a field that always has rows from one declaration and names from another while no type that always applies says
 * which of the two it is. Such a field has one node, the container written first, so the children of the other one would have none: no
 * input for them, and a write to them would be dropped without a report. Where a condition brings one of the two, the field has a node
 * for each.
 * @param edges - Every edge of the address.
 * @returns The feature's short name, or undefined when the field has no such declarations.
 */
export function readContainerFeature(
  edges: readonly EdgeInput[],
): string | undefined {
  const own = edges.flatMap(({ contributions }) => contributions.filter(isOwn));
  const lasting = own.filter(isUnconditional);
  const names = lasting.filter(({ children }) => children?.hasNames);
  const hasBoth = lasting.some(
    ({ id, children }) =>
      children?.hasRows && names.some((other) => other.id !== id),
  );
  if (!hasBoth) return undefined;
  const isOptional = createOptionReader(own);
  return lasting.some((input) => tellsContainer(input) && !isOptional(input))
    ? undefined
    : REFUSAL_TWO_CONTAINERS;
}

/** Tell a declaration of the field from what another field addresses to it and from the values of a tag. */
const isOwn = ({ host, admissionOnly }: ContributionInput): boolean =>
  !admissionOnly && host.climbSteps === 0 && host.group === undefined;

/** Tell a declaration that always applies, also by a condition that an author wrote as `true`. */
const isUnconditional = ({ gates }: ContributionInput): boolean =>
  gates.every(
    ({ condition, negated }) =>
      CONDITION_LITERAL_KEY in condition && condition.literal !== negated,
  );

/** Tell a declaration whose type, or whose alternatives together, leave the field one container at most. */
const tellsContainer = (input: ContributionInput): boolean =>
  [input.kinds?.explicit && input.kinds.names, readOfferedKinds(input)].some(
    (names) => names && !(names.includes('array') && names.includes('object')),
  );
