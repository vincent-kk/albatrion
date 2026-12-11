import type { Report, SettledOutcome, Touch } from '../../types/engineContract/operationOutcome';

/** What one operation did, as the engine's operation step reports it, for the outcome to be read from. */
export interface OperationScope {
  /** Field occurrences whose reading may differ, ascending (layout preorder); each listed once. */
  readonly candidates: readonly number[];
  /** `arrival`: the mount, every live field begins; `reload`: a whole load, every live field continues in place. */
  readonly entering?: 'arrival' | 'reload';
  /** Root occurrence of the load scope (a load or a subtree reset), -1 when the operation loads nothing. */
  readonly loadScope: number;
  /** The operation's target occurrence (the root for a load or a context change), -1 when none. */
  readonly target: number;
  /** Whether the operation wrote its target (a write or an update). */
  readonly isWrite: boolean;
  /** Whether a stored value outside the readings changed (the form context), so the operation commits. */
  readonly commits: boolean;
  /** Lifetimes whose interaction state the operation invalidates. */
  readonly interactionResets?: SettledOutcome['interactionResets'];
  /** Addresses written, exact. */
  readonly touches: readonly Touch[];
  /** Warnings and failures in delivery order. */
  readonly reports: readonly Report[];
  /** The value an input-origin write showed. */
  readonly emission?: { readonly value: unknown };
}
