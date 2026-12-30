import { allowsTogether } from '../../../../../../../foundations/utils/conditions/allowsTogether';
import { impliesOneOf } from '../../../../../../../foundations/utils/conditions/impliesOneOf';
import { joinNeeds } from '../../../../../../../foundations/utils/conditions/joinNeeds';
import type {
  ContributionInput,
  EdgeInput,
  GateInput,
} from '../../../../../structures/contract/types/graphInput';
import { REFUSAL_TWO_CONTAINERS } from '../../../constants/compileRefusal';
import { CONDITION_LITERAL_KEY } from '../../../constants/gateCondition';
import type { CompileUnit } from '../../../types/compileUnit';
import { createNeedsReader } from './createSupplyReader/createNeedsReader';
import { createExclusionReader } from './readContainerFeature/createExclusionReader';

/**
 * Name the refusal of a field that has rows from one declaration and names from another while no type says which of the two it is.
 * Its node is the container written first, so the children of the other one would have none: no input for them, and a write to them
 * would be dropped without a report. Where the two never apply together the one that does decides, and the field is served.
 * @param unit - The unit being compiled.
 * @param candidates - Every edge of the address.
 * @returns The feature's short name, or undefined when the field can never have both.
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
  const exclusion = createExclusionReader();
  const readNeeds = createNeedsReader(answersBehind, exclusion.note);
  const list = (inputs: readonly ContributionInput[]) =>
    inputs.flatMap(
      ({ gates }) =>
        readNeeds(gates.filter((gate) => !isLiteral(gate))) ?? [],
    );
  const [givers, others] = [own.filter(givesRows), names].map(list);
  const typed = list(own.filter(({ kinds }) => kinds?.explicit));
  return givers.some((one) =>
    others.some(
      (other) =>
        allowsTogether(one, other, exclusion.excludes) &&
        !impliesOneOf(joinNeeds(one, other), typed),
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
