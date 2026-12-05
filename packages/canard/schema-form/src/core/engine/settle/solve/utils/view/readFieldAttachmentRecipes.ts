import type { FieldReading } from '../../../types/solvedState';
import type { AttachmentRecipes } from './collectAttachments';
import { fieldAttachmentRecipes } from './fieldAttachmentRecipes';

/** 부착과 컨텍스트 · reads the prior row's recipe without retaining the solved view. */
export function readFieldAttachmentRecipes(reading: FieldReading | undefined): AttachmentRecipes | undefined {
  return reading ? fieldAttachmentRecipes.get(reading) : undefined;
}
