import type {
  BlueprintGate,
  PropertyDeclaration,
} from '../../../../../../structures/blueprint';
import type { AnalysisContext } from '../../../../types/analysis';
import { foldVerdict } from './listChildGates/foldVerdict';
import { judgePlace } from './listChildGates/judgePlace';

/**
 * List the conditions under which a declaration gives the children of a container. Every open alternative around it has to take
 * the container, which is one condition for each that conditions narrow: all children of all declarations in it ask that one.
 * @param context - Keeps the joined conditions and what each alternative was found to ask.
 * @param declaration - The declaration that states the children.
 * @param kind - `object` for properties, `array` for positions.
 * @returns The conditions of the declaration with those of the alternatives behind them; undefined when it never gives any.
 */
export function listChildGates(
  context: Pick<AnalysisContext, 'gateWays' | 'verdicts'>,
  { branch, gates }: Pick<PropertyDeclaration, 'branch' | 'gates'>,
  kind: 'object' | 'array',
): readonly BlueprintGate[] | undefined {
  const asked: BlueprintGate[] = [];
  let after = gates;
  let chosenBy = 0;
  for (let place = branch; place; place = place.around) {
    const verdict = judgePlace(context, place, kind);
    if (!verdict) return undefined;
    if ('gates' in place) {
      // The conditions of a piece hold those of the pieces around it, and what it takes is part of what the alternative asks.
      chosenBy ||= place.gates.length;
      continue;
    }
    after = after.slice(0, after.length - chosenBy);
    chosenBy = 0;
    if (verdict.asked.length > 0) asked.push(foldVerdict(context, after, verdict));
  }
  return asked.length === 0 ? gates : [...gates, ...asked];
}
