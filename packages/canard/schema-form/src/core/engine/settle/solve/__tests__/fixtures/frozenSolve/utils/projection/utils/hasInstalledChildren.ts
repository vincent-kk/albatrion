// Frozen from 5d8267fd8 for the independent Solve oracle.
import { getItemEntries } from '../../../../../../../../blueprint/index';
import type { BlueprintNode } from '../../../../../../../../blueprint/index';
import type { SolveInput } from '../../../../../../../types/solve';
import type { FieldSource } from '../../../../../../../types/sourceState';

/**
 * Check whether the selected recursive container has already installed child
 * lifetimes, using only its own bound slots.
 * @param input - Current source bindings and their slot resolver.
 * @param template - Branch whose child layout may already have been opened.
 * @param source - Owning source of the recursive occurrence.
 * @param kind - Container kind whose children are selected.
 * @param length - Bound array length before adding fixed positions.
 * @returns Whether this parent lifetime already owns an installed child.
 */
export function hasInstalledChildren(
  input: SolveInput,
  template: BlueprintNode,
  source: FieldSource,
  kind: 'object' | 'array',
  length: number,
): boolean {
  const instance = source.instance;
  if (instance === undefined) return false;
  if (kind === 'object')
    return template.childEntries.some(({ name, node }) =>
      isInstalled(name, node),
    );
  const positions = Math.max(length, template.prefixItems?.length ?? 0);
  for (let position = 0; position < positions; position++)
    if (
      getItemEntries(template, position).some(({ node }) =>
        isInstalled(position, node),
      )
    )
      return true;
  return false;

  /**
   * Check that the child belongs to the lifetime whose shape is being read.
   * @param name - Property name or array position in the selected layout.
   * @param node - Declaration used to resolve the child's slot.
   * @returns Whether that binding has an installed lifetime under this parent.
   */
  function isInstalled(name: string | number, node: BlueprintNode): boolean {
    const slot = input.resolveSourceSlot(
      [...source.path, name],
      node.id,
      source.slot,
    );
    const child = input.sources.get(slot);
    return child?.instance !== undefined && child.parent === instance;
  }
}
