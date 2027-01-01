import { isPlainObject } from '@winglet/common-utils/filter';

import { orderReferenceSettings } from '../../../../../../../foundations/utils/selection/orderReferenceSettings';
import { selectFacetDeclarations } from '../../../../../../../structures/blueprint';
import type { SchemaSite } from '../../../../../structures/contract/types/calculator';
import { readOwnDeclarations } from '../../../../../structures/contract/utils/declarations/readOwnDeclarations';

/**
 * List what the declarations of a field write, so that the one that gives a setting comes behind the others: the declarations
 * that give none come first, then those that do in the order in which their settings replace each other.
 * @param site - The facts of the field.
 */
export function listWritten({
  selections,
  settings,
  hasSeveralShapes,
}: SchemaSite): readonly Readonly<Record<string, unknown>>[] {
  const declarations = readOwnDeclarations(
    settings ??
      orderReferenceSettings(
        selections,
        ({ referencePriority }) => referencePriority,
      ),
  );
  const facets = selectFacetDeclarations(declarations, hasSeveralShapes);
  return [
    ...declarations.filter((declaration) => !facets.includes(declaration)),
    ...facets,
  ]
    .map(({ schema }) => schema)
    .filter(isPlainObject<Readonly<Record<string, unknown>>>);
}
