import type { FieldReading } from '../../../types/solvedState';
import type { AttachmentRecipes } from './collectAttachments';
import { fieldAttachmentRecipes } from './fieldAttachmentRecipes';

/**
 * Read the field-local ordered recipes.
 * @param reading - Predecessor reading at the selected lifetime, if installed
 * @returns The cached recipe or absence when the field has no attachments.
 */
export function readFieldAttachmentRecipes(reading: FieldReading | undefined): AttachmentRecipes | undefined {
  return reading ? fieldAttachmentRecipes.get(reading) : undefined;
}
