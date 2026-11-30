import type { SettlementState } from '../../types/settlementState';

/** Typed semantic state carried by the record runtime without a reverse dependency. */
export class SettlementRecord {
  /** Source bindings, baseline and memory of this mount. */
  readonly state: SettlementState;

  /** Public commit whose records hold this state. */
  publishedCommit?: number;

  /**
   * Associate semantic records with one mounted form runtime.
   * @param state - State owned by this root for its lifetime
   */
  constructor(state: SettlementState) {
    this.state = state;
  }
}
