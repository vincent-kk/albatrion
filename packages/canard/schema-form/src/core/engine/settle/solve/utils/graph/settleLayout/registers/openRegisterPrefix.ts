import type { FormulaCell, GateCell } from '../../../../types/checkpointRegister';
import type { DerivedResult } from '../../../../types/derivedResult';
import type { CheckpointRows } from '../../../projection/candidate/rows/CheckpointRows';
import type { LayoutRelation } from '../relations/layoutRelation';
import { RowRegisterAccess } from './RowRegisterAccess';

/**
 * Open the writable views of the row cells for one layout.
 * @param rows - Occurrence rows addressed by the candidate and relation
 * @returns Decision and formula access plus the relation binding step
 */
export function openRegisterPrefix(rows: CheckpointRows) {
  let relation: LayoutRelation | undefined;
  const decisionAddress = (key: string) => {
    const ordinal = relation?.occurrences.decisionOrdinal(key);
    return ordinal === undefined ? undefined : relation?.readerRows[ordinal];
  };
  const decisions = new RowRegisterAccess<boolean | undefined, GateCell>({
    read(key) {
      const address = decisionAddress(key);
      return address === undefined ? undefined : rows.readDecision(address, key);
    },
    write(key, cell) {
      const address = decisionAddress(key);
      if (address === undefined || address < 0) throw new Error('Missing register row for ' + key);
      rows.writeDecision(address, key, cell);
    },
    make: (value, order) => ({ value, order }),
  });
  const computed = new RowRegisterAccess<DerivedResult, FormulaCell>({
    read: (slot) => rows.readFormula(slot),
    write: (slot, cell) => rows.writeFormula(slot, cell),
    make: (value, order) => ({ value, order, proof: 0 }),
    readHeld({ value }) {
      return value.isFormula || value.isInitialHold || value.evaluation
        ? { key: value.key, strategy: value.strategy, value: value.value, isFormula: false }
        : value;
    },
  });
  return {
    decisions,
    computed,
    /** Bind decision writers to the same concrete host addresses as their forward incidences. */
    bind(graph: LayoutRelation) { relation = graph; },
  };
}
