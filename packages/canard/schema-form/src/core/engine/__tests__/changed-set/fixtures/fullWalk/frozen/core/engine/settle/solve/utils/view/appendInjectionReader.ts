// Frozen for judge W from src/core/engine/settle/solve/utils/view/appendInjectionReader.ts at 544b08ba1.
import type { FieldReading, InjectAttachment } from '@/schema-form/core/engine/settle/types/solvedState';

/** The unattached reading's accessor shares its implementation with all other unattached readings. */
const EMPTY_INJECTION_READER = Object.getOwnPropertyDescriptors({
  get injectDeclarations() {
    return [];
  },
});

/**
 * Install the reading's own injection accessor before adding its remaining fields.
 * @param reading - Partially built reading without an injection field
 * @param injections - Installed attachments, when the field declares handlers
 */
export function appendInjectionReader(
  reading: object,
  injections: readonly InjectAttachment[] | undefined,
): asserts reading is Pick<FieldReading, 'injectDeclarations'> {
  Object.defineProperties(reading, injections?.length
    ? Object.getOwnPropertyDescriptors({
        get injectDeclarations() {
          return injections.map(({ rule }) => rule.declaration);
        },
      })
    : EMPTY_INJECTION_READER);
}
