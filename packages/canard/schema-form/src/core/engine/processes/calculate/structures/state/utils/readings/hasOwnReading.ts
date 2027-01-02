import type { FormReading } from '../../types/formReading';
import { readSelection } from '../selections/readSelection';
import { matchesContainerKind } from './matchesContainerKind';

/**
 * Tell whether a container reads a source as its own value, also an empty one. Without such a source it has no value and reads as
 * undefined unless a child supplies one. A form that was never given data reads as an empty container, so that a form without initial
 * data has a value from the start. One of several types that is edited whole does not: nothing says that it is an object, and an empty one leaves no text
 * to type.
 * @param state - The form; reads the kinds and whether it was given data.
 * @param id - A container occurrence.
 * @param source - What is stored there, or is about to be.
 * @returns False for a source that is absent or that its kind cannot read.
 */
export const hasOwnReading = (
  state: FormReading,
  id: number,
  source: unknown,
): boolean =>
  matchesContainerKind(state.kind[id], source) ||
  (source === undefined &&
    state.parent[id] < 0 &&
    !state.hasReceivedData &&
    !readSelection(state, id)?.isEditedWhole);
