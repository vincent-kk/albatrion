import type { FormulaCell, RegisterCell } from '../types/checkpointRegister';
import type { DerivedResult } from '../types/derivedResult';
import { RowRegisterAccess } from '../utils/graph/settleLayout/registers/RowRegisterAccess';

/** Supply addressed cells when testing the register prefix without a projected layout. */
export function openRegisterFixture<Value, Cell extends RegisterCell<Value>>(
  make: (value: Value, order: number) => Cell,
) {
  const cells = new Map<string, Cell>();
  return new RowRegisterAccess({
    make,
    read: (key) => cells.get(key),
    write(key, cell) {
      if (cell) cells.set(key, cell);
      else cells.delete(key);
    },
  });
}

/** Open both row channels for an isolated schedule or rollback test. */
export function openFormulaRegisterFixture() {
  return {
    decisions: openRegisterFixture<boolean | undefined, RegisterCell<boolean | undefined>>(
      (value, order) => ({ value, order }),
    ),
    computed: openRegisterFixture<DerivedResult, FormulaCell>((value, order) => ({ value, order, proof: 0 })),
  };
}
