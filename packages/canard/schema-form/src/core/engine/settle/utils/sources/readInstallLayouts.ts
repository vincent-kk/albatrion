import type { BlueprintNode } from '../../../blueprint';
import type { NodeStrategy } from '../../../types/strategy';

/**
 * Choose the layouts that can bind descendants during source installation.
 * @param layouts - All authored candidates for the receiving slot
 * @param selected - The template currently binding this slot
 * @param strategy - Strategy of the aligned owner, if known
 * @returns Candidate layouts that retain or can bind real child routes
 */
export function readInstallLayouts(
  layouts: readonly BlueprintNode[],
  selected: BlueprintNode,
  strategy: NodeStrategy | undefined,
): readonly BlueprintNode[] {
  return layouts.filter(
    (layout) =>
      layout.strategyCapability.kind !== 'terminal' ||
      layout.materializeChildren !== undefined ||
      layout.childEntries.length > 0 ||
      layout.item !== undefined ||
      layout.prefixItems !== undefined ||
      (strategy === 'branch' && layout.id === selected.id),
  );
}
