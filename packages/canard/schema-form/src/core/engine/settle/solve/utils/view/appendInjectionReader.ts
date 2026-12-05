import type { FieldReading } from '../../../types/solvedState';
import type { AttachmentRecipes } from './collectAttachments';
import { fieldAttachmentRecipes } from './fieldAttachmentRecipes';

/** The unattached reading's accessor shares its implementation with all other unattached readings. */
const EMPTY_INJECTION_READER = Object.getOwnPropertyDescriptors({
  get injectDeclarations() {
    return [];
  },
});

/**
 * Install the reading's own injection accessor from the ordered recipes.
 * @param reading - Partially built reading without an injection field
 * @param recipes - Installed attachments, when the field declares handlers
 * @returns Nothing. The reading presents declarations in attachment order.
 */
export function appendInjectionReader(
  reading: object,
  recipes: AttachmentRecipes | undefined,
): asserts reading is Pick<FieldReading, 'injectDeclarations'> {
  if (recipes) fieldAttachmentRecipes.set(reading, recipes);
  const injections = recipes?.injects;
  Object.defineProperties(reading, injections?.length
    ? Object.getOwnPropertyDescriptors({
        get injectDeclarations() {
          return injections.map(({ rule }) => rule.declaration);
        },
      })
    : EMPTY_INJECTION_READER);
}
