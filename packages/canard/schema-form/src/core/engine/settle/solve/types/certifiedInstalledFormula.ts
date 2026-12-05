/** Transient input proof for a reached acyclic register with a completed installation. */
export interface CertifiedInstalledFormula {
  /** Slot whose dependency addresses remain unchanged at this point in the sweep. */
  readonly installedFormulaSlot?: string;
}
