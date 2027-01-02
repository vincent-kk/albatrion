import type { FieldNodeRecord } from '../../../../structures/record';

/**
 * List what a form keeps for its inactive addresses.
 * @param root - A node of the form.
 * @returns The published entries, each outermost inactive address with everything it keeps.
 */
export function collectRetainedSlotSources<Self extends FieldNodeRecord<Self>>(
  root: Self,
): { path: string; source: unknown }[] {
  return (root.rootNode.__inactiveValues__ ?? []).map(({ path, value }) => ({
    path,
    source: value,
  }));
}
