import {
  GATE,
  SELECTION,
} from '../../../structures/graph/constants/occurrenceKinds';
import type { OCCURRENCE_COLUMNS } from '../../../structures/state/types/occurrenceTable';
import type { State } from '../../../structures/state/types/state';
import type { Counters } from './listCounterDifferences';

type Column = (typeof OCCURRENCE_COLUMNS)[number];
/** Tells whether a changed entry names nothing but the undone operation. */
type StampRule = (
  state: State,
  value: unknown,
  before: Counters,
  id: number,
) => boolean;

/** The stamp names a value of one clock that the undone operation gave out, and no later one repeats it. */
const isEnded =
  (clock: keyof Counters): StampRule =>
  (state, value, before) =>
    Number(value) > before[clock] && Number(value) <= state[clock];
const isEndedOperation = isEnded('operation');
const isEndedRevision = isEnded('revision');
const isEndedObservation = isEnded('observation');

/** Columns the journal leaves alone, with what an undone operation may leave in them. */
const STAMPS: Partial<Record<Column, StampRule>> = {
  listedAt: isEndedOperation,
  baseFlipAt: (state, value, before, id) =>
    isEndedOperation(state, value, before, id) &&
    Number(value) < state.baselineOp,
  itemsAt: isEndedOperation,
  // The two clocks `enqueue` compares with. A stamp of the other one can be what the right one shows next, and the reader
  // would be passed over.
  queuedAt: (state, value, before, id) =>
    state.kind[id] === GATE || state.kind[id] === SELECTION
      ? isEndedRevision(state, value, before, id)
      : isEndedObservation(state, value, before, id),
  savedAt: isEndedOperation,
  containersAt: isEnded('containerRevision'),
  // Bits count only for the operation `savedAt` names.
  savedColumns: () => true,
  builtAt: isEndedOperation,
  // Without a twin the next commit builds the container in full.
  twin: (_, value) => value === null,
  solvedTwin: (_, value) => value === null,
  twinEnd: (_, value) => value === undefined,
};

/**
 * Tell whether an entry that differs after an undone input is a stamp no later operation takes for its own.
 * @param state - The form after the input was undone.
 * @param name - The column.
 * @param id - The occurrence.
 * @param before - The counters before the input.
 * @returns False for a column the journal restores.
 */
export const isStampLeft = (
  state: State,
  name: Column,
  id: number,
  before: Counters,
): boolean => STAMPS[name]?.(state, state[name][id], before, id) ?? false;
