import type {
  OpenAlternative,
  PropertyDeclaration,
} from '../../../../../../structures/blueprint';
import type { AdmissionWays } from '../../../types/admission';
import { joinGates } from './listAdmissions/joinGates';
import { judgeAlternative } from './listAdmissions/judgeAlternative';

/**
 * List the conditions under which a declaration gives the children of a container: every open alternative around it has to take
 * the container. An alternative as a whole takes what all declarations that apply in it take.
 * @param declaration - The declaration that states the children.
 * @param kind - `object` for properties, `array` for positions.
 * @returns For each way in which it gives them, its conditions with those of the declaration; no two ways hold together. Empty
 *   where it never does, and its own conditions alone where it always does.
 */
export function listAdmissions(
  { branch, gates }: Pick<PropertyDeclaration, 'branch' | 'gates'>,
  kind: 'object' | 'array',
): AdmissionWays {
  let ways: AdmissionWays = [gates];
  let around: OpenAlternative | undefined = branch;
  for (; around && ways.length > 0; around = around.around) {
    const { yes } = judgeAlternative(around, kind);
    ways = ways.flatMap((held) =>
      yes.flatMap((asked) => {
        const joined = joinGates(held, asked);
        return joined ? [joined] : [];
      }),
    );
  }
  return ways;
}
