import {
  type BlueprintGate,
  type BlueprintNode,
  type PropertyDeclaration,
  createBlueprintGate,
} from '../../../../structures/blueprint';

/**
 * Read the condition that an entry of `controls.fields` states for its children. It counts only while its author gives children.
 * @param owner - The declaration that states the entry.
 * @param index - The position of the entry.
 * @param childGates - When those in an open alternative give children (`BlueprintNode.childGates`).
 * @returns The condition in the frame of the parent; undefined where the entry states none or its author gives no children.
 */
export function readEntryGate(
  owner: Pick<PropertyDeclaration, 'id' | 'childActiveGates'>,
  index: number,
  childGates: BlueprintNode['childGates'],
): BlueprintGate | undefined {
  const stated = owner.childActiveGates?.[index];
  if (!stated || !childGates?.has(owner.id)) return stated;
  const appliesWhen = childGates.get(owner.id);
  return appliesWhen && createBlueprintGate({ ...stated, appliesWhen });
}
