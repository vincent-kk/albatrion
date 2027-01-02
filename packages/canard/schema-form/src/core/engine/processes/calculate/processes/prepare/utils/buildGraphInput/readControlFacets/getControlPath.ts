import { appendSegment } from '@/schema-form/helpers/jsonPointer';

/**
 * Get the authored address of a control.
 * @param schemaPath - Address of the schema that authors it
 * @param key - The control's name
 * @returns The address the blueprint compiles the control at
 */
export const getControlPath = (schemaPath: string, key: string): string =>
  appendSegment(appendSegment(schemaPath, 'controls'), key);
