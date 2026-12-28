import { ARRAY } from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../../../structures/graph/types/graph';

/**
 * Validate a read through a shell using the authored regions, without allocating any occurrences.
 * @param template - The graph of the first shell.
 * @param at - The shell's local coordinate.
 * @param steps - The remaining authored address.
 * @returns Whether the address names a declared field, including a whole container.
 */
export function hasDeclaredPath(
  template: Graph,
  at: number,
  steps: readonly (string | number)[],
): boolean {
  for (const step of steps) {
    const region = template.propertyRegions?.get(at);
    if (region) {
      template = region;
      at = 0;
    }
    if (template.kind[at] === ARRAY) {
      const position = Number(step);
      if (
        !Number.isSafeInteger(position) ||
        position < 0 ||
        String(position) !== String(step)
      )
        return false;
      const item = template.prefix[at]?.[position] ?? template.template[at];
      if (!item) return false;
      template = item;
      at = 0;
    } else {
      const child = template.childByKey[at]?.get(String(step))?.[0];
      if (child === undefined) return false;
      at = child;
    }
  }
  return true;
}
