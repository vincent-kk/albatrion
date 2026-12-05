import type { DerivedResult } from './derivedResult';

/** Result held by the occurrence that supplied it. */
export interface RegisterCell<Value> {
  /** Last canonical result, including an explicitly undefined gate decision. */
  readonly value: Value;
  /** Installation position in the prefix that produced this result. */
  readonly order: number;
}

/** Formula result and proof that it can be compared at another layout boundary. */
export interface FormulaCell extends RegisterCell<DerivedResult> {
  /** Zero means no certificate. The sign encodes permission to use the edit journal. */
  proof: number;
}

/** Extra decision cells when this occurrence hosts at least one gate. */
export interface RegisterRange {
  /** Formula that last supplied the typed slot. */
  readonly formula: FormulaCell | undefined;
  /** Decisions by bound key in this occurrence. */
  readonly decisions: Map<string, RegisterCell<boolean | undefined>>;
  /** Row editor token that may still update the decision range. */
  readonly owner: object;
}
