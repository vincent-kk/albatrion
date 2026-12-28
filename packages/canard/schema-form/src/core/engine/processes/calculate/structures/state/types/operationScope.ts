import type { SettledOutcome, Touch } from '../../contract/types/operationOutcome';
import type { OperationReports } from './operationReports';

/** What one operation did, as the engine's operation step reports it, for the outcome to be read from. */
export interface OperationScope {
  /** Field occurrences whose reading may differ, in layout order, each listed once; a lifetime that began in the operation (it has no reading yet) is listed as arriving. */
  readonly candidates: readonly number[];
  /** `arrival`: the mount, every live field begins; `reload`: a whole load, every live field that holds an earlier lifetime continues in place. */
  readonly entering?: 'arrival' | 'reload';
  /** Root occurrence of the load scope (a load or a subtree reset), -1 when the operation loads nothing. */
  readonly loadScope: number;
  /** The operation's target occurrence (the root for a load or a context change), -1 when none. */
  readonly target: number;
  /** Whether the operation wrote its target (a write, an update or an array verb). */
  readonly isWrite: boolean;
  /** Whether a stored value outside the readings changed (the form context), so the operation commits. */
  readonly commits: boolean;
  /** Lifetimes whose interaction state the operation invalidates. */
  readonly interactionResets?: SettledOutcome['interactionResets'];
  /** Addresses written, exact. */
  readonly touches: readonly Touch[];
  /** Warnings and failures; undefined when there is none. */
  readonly reports: OperationReports | undefined;
  /** The value an input-origin write showed. */
  readonly emission?: { readonly value: unknown };
  /** Lifetimes that ended, in previous-layout preorder, with the load original each had. */
  readonly departures: SettledOutcome['departures'];
  /** Continuing lifetimes whose address changed, with the address each had. */
  readonly relocations: SettledOutcome['relocations'];
  /** Occurrences the caller's write addressed besides `target`: the item root an array verb writes. */
  readonly addressed: readonly number[];
  /** The array verb's result, undefined when its verb names none. */
  readonly verbResult?: { readonly value: unknown };
}
