import { itemFoldKey } from './compileSchema/itemFoldKey';
import type { Kind, Template } from './types';

/**
 * Read the kind group's authored child routes before applying field selection.
 * @param template - Reference template carrying all declared child routes.
 * @param types - Types of the deciding union declaration.
 * @param schemaPath - Deciding declaration's authored location.
 * @returns Whether this union row has a branch layout.
 */
export function hasUnionLayoutChildren(
  template: Template,
  types: readonly Kind[],
  schemaPath?: string,
): boolean {
  const key = itemFoldKey(types);
  return (
    template.layoutChildren?.some(
      ({ kind, path, types: routeTypes }) =>
        types.includes(kind) &&
        (schemaPath === undefined ||
          path === schemaPath ||
          path.startsWith(schemaPath + '/') ||
          (routeTypes !== undefined && itemFoldKey(routeTypes) === key)),
    ) ?? false
  );
}
