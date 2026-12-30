import type {
  ContributionInput,
  EdgeInput,
  GateInput,
} from '../../../../../structures/contract/types/graphInput';
import { REFUSAL_TWO_CONTAINERS } from '../../../constants/compileRefusal';
import { CONDITION_LITERAL_KEY } from '../../../constants/gateCondition';
import type { CompileUnit } from '../../../types/compileUnit';
import { createNeedsReader } from './createSupplyReader/createNeedsReader';
import { canMeetUncovered } from './readContainerFeature/canMeetUncovered';
import { createComparisonReader } from './readContainerFeature/createComparisonReader';
import { createOptionReader } from './readContainerFeature/createOptionReader';
import { readOfferedKinds } from './readOfferedKinds';

/**
 * Name the refusal of a field that certainly has rows from one declaration and names from another at once while no type says which of
 * the two it is. Its node is the container written first, so the children of the other one would have none: no input for them, and
 * a write to them would be dropped without a report. A form is refused only for what is certain (`canMeetUncovered`): where the
 * conditions of the declarations cannot be told apart, the form can be one that works.
 * @param unit - The unit being compiled.
 * @param candidates - Every edge of the address.
 * @returns The feature's short name, or undefined when nothing proves that the field has both.
 */
export function readContainerFeature(
  { answersBehind }: CompileUnit,
  candidates: readonly EdgeInput[],
): string | undefined {
  if (!candidates.some(({ contributions }) => contributions.some(givesRows)))
    return undefined;
  const own = candidates.flatMap(({ contributions }) =>
    contributions.filter((input) => isOwn(input) && !input.gates.some(isNever)),
  );
  const names = own.filter(givesNames);
  if (names.length === 0) return undefined;
  const comparisons = createComparisonReader();
  const readNeeds = createNeedsReader(answersBehind, comparisons.note);
  const list = (inputs: readonly ContributionInput[]) =>
    inputs.flatMap(
      ({ gates }) =>
        readNeeds(gates.filter((gate) => !isLiteral(gate))) ?? [],
    );
  const [givers, others] = [own.filter(givesRows), names].map(list);
  const isOptional = createOptionReader(own);
  const types = list(
    own.filter((input) => !isOptional(input) && tellsContainer(input)),
  );
  return givers.some((one) =>
    others.some((other) =>
      canMeetUncovered(one, other, types, comparisons.read),
    ),
  )
    ? REFUSAL_TWO_CONTAINERS
    : undefined;
}

/** Tell a declaration of the field from what another field addresses to it and from the values of a tag. */
const isOwn = ({ host, admissionOnly }: ContributionInput): boolean =>
  !admissionOnly && host.climbSteps === 0 && host.group === undefined;

/** Tell a condition that an author wrote as `true` or `false`, which asks for nothing. */
const isLiteral = ({ condition }: GateInput): boolean =>
  CONDITION_LITERAL_KEY in condition;

/** Tell a condition that never holds. */
const isNever = ({ condition, negated }: GateInput): boolean =>
  CONDITION_LITERAL_KEY in condition && condition.literal === negated;

const givesRows = ({ children }: ContributionInput): boolean =>
  children?.hasRows === true;

const givesNames = ({ children }: ContributionInput): boolean =>
  children?.hasNames === true;

/** Tell a declaration whose type, or whose alternatives together, leave the field one container at most. */
const tellsContainer = (input: ContributionInput): boolean =>
  [input.kinds?.explicit && input.kinds.names, readOfferedKinds(input)].some(
    (names) => names && !(names.includes('array') && names.includes('object')),
  );
