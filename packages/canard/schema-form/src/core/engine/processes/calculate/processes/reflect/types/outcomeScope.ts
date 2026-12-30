import type { FieldNodeInputLifetime, FieldNodeRecord, Publication } from '../../../../../structures/record';
import type { FieldNodeWriteKind } from '../../../../../foundations/types/value';
import type { Calculator, OccurrenceRef, OperationInput } from '../../../structures/contract/types/calculator';
import type { SettledOutcome } from '../../../structures/contract/types/operationOutcome';
import type { PublishedLifetimes } from './publishedLifetimes';
import type { RecordBinding } from '../../../structures/binding/types/recordBinding';

/**
 * Everything the steps of one outcome's publication share: the call, the outcome, the root's binding, the delivery,
 * and what earlier steps hand to later ones. Every member is present, so the object has one shape.
 */
export interface OutcomeScope<Self extends FieldNodeRecord<Self>> {
  /** The record the call addressed (the root for a load or a context change). Kind: operation scratch. */
  readonly target: Self;
  /** The root's engine, at the outcome's boundary. Kind: operation scratch. */
  readonly engine: Calculator;
  /** The operation the outcome answers. Kind: operation scratch. */
  readonly input: OperationInput;
  /** The outcome being published. Kind: operation scratch. */
  readonly outcome: SettledOutcome;
  /** The root's records by lifetime. Kind: operation scratch. */
  readonly binding: RecordBinding<Self>;
  /** The call's write kind. Kind: operation scratch. */
  readonly kind: FieldNodeWriteKind;
  /** The input lifetime of an input-origin write or update; undefined otherwise. Kind: operation scratch. */
  readonly lifetime: FieldNodeInputLifetime | undefined;
  /** The publication being assembled. Kind: operation scratch. */
  readonly delivery: Publication<Self>;
  /** The records whose lifetimes departed, by lifetime and in `departures` order; filled by the departures step. Kind: operation scratch. */
  readonly retired: Map<OccurrenceRef, Self>;
  /** The lifetimes whose readings were installed; set by the readings step. Kind: operation scratch. */
  published: PublishedLifetimes<Self>;
  /** The commit number installed; set by the runtime-facts step, 0 before it. Kind: operation scratch. */
  commitNumber: number;
}
