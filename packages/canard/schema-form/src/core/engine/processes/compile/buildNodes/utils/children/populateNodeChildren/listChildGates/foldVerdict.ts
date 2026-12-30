import {
  type BlueprintGate,
  createBlueprintGate,
  describeGate,
} from '../../../../../../../structures/blueprint';
import type { AnalysisContext } from '../../../../../types/analysis';
import type { Verdict } from '../../../../../types/verdict';

/**
 * Join what an open alternative asks into one condition, which counts as passed while nothing is decided: no piece is chosen
 * then, and the types that are written take the container.
 * @param context - Keeps the joined conditions; gains a new one.
 * @param after - The conditions the alternative stands under itself, told from the container.
 * @param verdict - What it asks (`judgePlace`); at least one condition.
 */
export function foldVerdict(
  { gateWays }: Pick<AnalysisContext, 'gateWays'>,
  after: readonly BlueprintGate[],
  { asked, name: verdict }: Verdict,
): BlueprintGate {
  const name = JSON.stringify(after.map(describeGate)) + verdict;
  const condition =
    gateWays.get(name) ??
    Object.freeze({ id: gateWays.size, lists: [asked], after });
  gateWays.set(name, condition);
  return createBlueprintGate({
    kind: 'ways',
    schemaPath: asked[0].schemaPath,
    condition,
    isAssumed: true,
  });
}
