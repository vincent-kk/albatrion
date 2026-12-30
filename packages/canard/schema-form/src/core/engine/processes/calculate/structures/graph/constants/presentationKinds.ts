import { ABSENT_ROWS, FLAG } from './occurrenceKinds';

/**
 * Whether an occurrence of each kind is a presentation rule, by kind: one that is decided once on the settled values, and from
 * which nothing is calculated. It stands for its owner (`Graph.owner`), whose reading shows its result. It is a list and no
 * function, because every changed value asks it several times.
 */
export const IS_PRESENTATION: readonly boolean[] = Object.freeze(
  Array.from(
    { length: ABSENT_ROWS + 1 },
    (_, kind) => kind === FLAG || kind === ABSENT_ROWS,
  ),
);
