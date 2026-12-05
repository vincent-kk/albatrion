import type { FieldReading } from '../../../types/solvedState';
import type { AttachmentRecipes } from './collectAttachments';

/** Field-scoped recipes release with the row that owns their declarations. */
const readingRecipes = new WeakMap<object, AttachmentRecipes>();

/** 부착과 컨텍스트 · reads the prior row's recipe without retaining the solved view. */
export function readFieldAttachmentRecipes(reading: FieldReading | undefined): AttachmentRecipes | undefined {
  return reading ? readingRecipes.get(reading) : undefined;
}

/** The unattached reading's accessor shares its implementation with all other unattached readings. */
const EMPTY_INJECTION_READER = Object.getOwnPropertyDescriptors({
  get injectDeclarations() {
    return [];
  },
});

/**
 * 부착과 컨텍스트 · install the reading's own injection accessor from the ordered recipes.
 * @param reading - Partially built reading without an injection field
 * @param recipes - Installed attachments, when the field declares handlers
 */
export function appendInjectionReader(
  reading: object,
  recipes: AttachmentRecipes | undefined,
): asserts reading is Pick<FieldReading, 'injectDeclarations'> {
  if (recipes) readingRecipes.set(reading, recipes);
  const injections = recipes?.injects;
  Object.defineProperties(reading, injections?.length
    ? Object.getOwnPropertyDescriptors({
        get injectDeclarations() {
          return injections.map(({ rule }) => rule.declaration);
        },
      })
    : EMPTY_INJECTION_READER);
}
