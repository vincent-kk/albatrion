import type { FieldNodeInputLifetime } from '../../../../../structures/record';
import type { OccurrenceRef } from '../../../structures/contract/types/formEngine';

/**
 * What one settled outcome contributes to the input refresh decision (the product's RequestRefresh, fed by
 * `SettledOutcome.touches`, `emission` and the readings): the addresses it wrote by writer, the input that emitted it,
 * and the lifetimes whose shown reading it changed.
 */
export interface RefreshMember {
  /** Pointers the caller wrote, each true when the write replaced everything below. */
  readonly callerWrites: ReadonlyMap<string, boolean>;
  /** Pointers a handler or formula of another field than the operation's target wrote. */
  readonly foreignWrites: ReadonlyMap<string, boolean>;
  /** The target lifetime and its input lifetime, when the operation is an input element's emission. */
  readonly emitter?: { readonly ref: OccurrenceRef; readonly lifetime: FieldNodeInputLifetime };
  /** Lifetimes that began, or whose value or source differs by identity. */
  readonly changed: ReadonlySet<OccurrenceRef>;
}
