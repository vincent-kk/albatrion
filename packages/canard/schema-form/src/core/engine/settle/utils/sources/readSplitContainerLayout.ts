import type { BlueprintNode } from '../../../blueprint';
import type { FieldPath } from '../../types/address';
import { readMixedContainerLayouts } from './readMixedContainerLayouts';

/** Separate authored shapes for the object and array portions of one source. */
interface SplitContainerLayout {
  /** Layout for named children and object presence. */
  readonly object: BlueprintNode;
  /** Layout for positioned children and array extent. */
  readonly array: BlueprintNode;
}

/**
 * Resolve the split layout declared at this address across all its shared alternatives.
 * @param template - A template of the bound address.
 * @param path - Address whose named alternatives share a source.
 * @param host - Template containing the authored declaration edges for the address.
 * @param layouts - Additional placements of the same named address, when bound together.
 * @returns Both layouts when the address declares names and positions together.
 */
export function readSplitContainerLayout(
  template: BlueprintNode,
  path: FieldPath,
  host?: BlueprintNode,
  layouts: readonly BlueprintNode[] = [template],
): SplitContainerLayout | undefined {
  const name = path.at(-1);
  if (typeof name === 'string' && layouts.length > 1) {
    const split = readMixedContainerLayouts(layouts);
    if (split) return split;
  }
  if (!host?.hasPropertyCandidates || typeof name !== 'string')
    return declaresNames(template) && declaresPositions(template)
      ? { object: template, array: template }
      : undefined;
  let object: BlueprintNode | undefined;
  let array: BlueprintNode | undefined;
  for (const entry of host.childEntries) {
    if (entry.name !== name) continue;
    if (declaresNames(entry.node)) object ??= entry.node;
    if (declaresPositions(entry.node)) array ??= entry.node;
    if (object && array) return { object, array };
  }
  return undefined;
}

/** Whether this template declares named children in its source. */
const declaresNames = (node: BlueprintNode): boolean =>
  node.childEntries.length > 0;

/** Whether this template gives array positions their own bindings. */
const declaresPositions = (node: BlueprintNode): boolean =>
  node.item !== undefined || node.prefixItems !== undefined;
