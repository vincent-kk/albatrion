import type {
  ContainerKind,
  PropertyDeclaration,
} from '../../../../../../structures/blueprint';

/**
 * Name the children that a declaration writes for one container, wherever a layout meets them.
 * @param declaration - The declaration.
 * @param kind - `object` for properties, `array` for positions.
 */
export const nameChildren = (
  { schemaPath }: Pick<PropertyDeclaration, 'schemaPath'>,
  kind: ContainerKind,
): string => `${kind} ${schemaPath}`;
