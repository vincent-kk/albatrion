import type { FieldNodeRecord } from '../../../record';
import type { RecordBinding } from '../../publish';
import type { FormEngine, OperationInput } from '../../types/engineContract/formEngine';
import type { SettledOutcome } from '../../types/engineContract/operationOutcome';

/** The settlement state of a root served by a contract engine: the engine and the root's records by lifetime. */
export interface EngineBinding<Self extends FieldNodeRecord<Self>> {
  /** The root's engine. */
  readonly engine: FormEngine;
  /** The root's records by lifetime and the publisher's memos. */
  readonly binding: RecordBinding<Self>;
  /** The mount operated at attachment and not yet published, with its input: published with the next settled outcome
   * publishes anything, or alone by the mount entry. Kind: operation scratch. */
  heldMount?: { readonly input: OperationInput; readonly outcome: SettledOutcome };
}
