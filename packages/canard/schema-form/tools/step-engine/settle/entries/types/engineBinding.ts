import type { FieldNodeRecord } from '../../../record';
import type { RecordBinding } from '../../publish';
import type { FormEngine } from '../../types/engineContract/formEngine';

/** The settlement state of a root served by a contract engine: the engine and the root's records by lifetime. */
export interface EngineBinding<Self extends FieldNodeRecord<Self>> {
  /** The root's engine. */
  readonly engine: FormEngine;
  /** The root's records by lifetime and the publisher's memos. */
  readonly binding: RecordBinding<Self>;
}
