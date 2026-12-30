import type { Needs } from '../../../../../../../../foundations/utils/conditions/types/needs';
import { impliesOneOf } from '../../../../../../../../foundations/utils/conditions/impliesOneOf';
import { joinNeeds } from '../../../../../../../../foundations/utils/conditions/joinNeeds';
import type { Comparison } from './createComparisonReader';
import { findCommonValue } from './canMeetUncovered/findCommonValue';
import { nameVariable } from './canMeetUncovered/nameVariable';

/**
 * Tell whether it is certain that two declarations can apply together while none of some others does. Conditions that ask different
 * things can depend on each other in ways that no name tells, so only these cases are certain: one of the two applies whenever the
 * other one does, or all that matters asks one thing (`nameVariable`), of which a value answers it.
 * @param one - What the one needs.
 * @param other - What the other one needs.
 * @param types - What each of the others needs.
 * @param read - Reads what a condition compares, by its name.
 * @returns False also where it is unknown.
 */
export function canMeetUncovered(
  one: Needs,
  other: Needs,
  types: readonly Needs[],
  read: (name: string) => Comparison | undefined,
): boolean {
  const both = joinNeeds(one, other);
  const asked = [...one.fixed, ...other.fixed];
  const isBarred = (needs: Needs): boolean =>
    [...needs.fixed].some((each) =>
      asked.some(
        (met) =>
          nameVariable(met, read) === nameVariable(each, read) &&
          !findCommonValue([met, each], [], read),
      ),
    );
  if (isBarred(one) || isBarred(other) || impliesOneOf(both, types)) return false;
  const rest = types.filter((needs) => !isBarred(needs));
  const isNested = impliesOneOf(one, [other]) || impliesOneOf(other, [one]);
  if (rest.length === 0 && isNested) return true;
  const isAlways = asked.length === 0 && both.joined.length === 0;
  // A condition that always holds would be none, so a single one can fail.
  if (rest.length === 1 && isAlways) return true;
  if ([both, ...rest].some(({ joined }) => joined.length > 0)) return false;
  const variables = [...asked, ...rest.flatMap(({ fixed }) => [...fixed])].map(
    (each) => nameVariable(each, read),
  );
  return (
    variables.every((variable) => variable === variables[0]) &&
    findCommonValue(asked, rest.map(({ fixed }) => [...fixed]), read)
  );
}
