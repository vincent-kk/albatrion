import type { FieldReading } from '../../../types/solvedState';

/**
 * Read the solved child binding used by the record factory.
 * @param field - Solved reading carrying its authored edge
 * @returns Bound child entry, absent for the root
 */
export const recordBinding = ({ entry }: FieldReading): FieldReading['entry'] =>
  entry;
