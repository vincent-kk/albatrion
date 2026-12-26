import type { FieldNodeRecord } from '../../../../../structures/record';
import type { RecordBinding } from './recordBinding';
import type { Calculator } from '../../contract/types/calculator';

/** The settlement state of a root served by a contract engine: the engine and the root's records by lifetime. */
export interface EngineBinding<Self extends FieldNodeRecord<Self>> {
  /** The root's engine. */
  readonly engine: Calculator;
  /** The root's records by lifetime and the publisher's memos. */
  readonly binding: RecordBinding<Self>;
}
