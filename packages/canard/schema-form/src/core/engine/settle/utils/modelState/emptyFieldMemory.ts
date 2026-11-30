import type { FieldMemory } from '../../types/fieldMemory';

/** Canonical memory of a lifetime with no committed decisions or interaction. */
export const EMPTY_FIELD_MEMORY: FieldMemory = {
  isEdited: false,
  isTouched: false,
  resetInteractionDecisions: [],
};
