import { LEAF } from '../../../graph/constants/occurrenceKinds';
import type { FormReading } from '../../types/formReading';
import { readWhole } from './readWhole';

/**
 * Read the value that a live field shows as one, without fields below it: what a leaf reads, or what an object or a list shows
 * whole (`readWhole`). A path below the field leads into this value.
 * @param state - The form.
 * @param id - A live field occurrence.
 * @returns The value; undefined for a container that divides its source or reads none, and for a leaf without a value.
 */
export const readUndivided = (state: FormReading, id: number): unknown =>
  state.kind[id] === LEAF
    ? state.solved[id]
    : readWhole(state, id, state.stored[state.slot[id]]);
