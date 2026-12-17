import type { EffectiveSchema } from '../../../../../structures/blueprint';
import type { FieldNodeRecord } from '../../../../../structures/record';
import type { OccurrenceRef, Reading } from '../../contract/types/calculator';
import type { ContributionInput } from '../../contract/types/graphInput';

/** The records of one root served by a contract engine, and the publisher's memos of product lookups. */
export interface RecordBinding<Self extends FieldNodeRecord<Self>> {
  /** The record bound to each live lifetime. Kind: instance structure. */
  readonly records: Map<OccurrenceRef, Self>;
  /** The lifetime each bound record publishes. Kind: instance structure. */
  readonly refs: WeakMap<object, OccurrenceRef>;
  /**
   * The schema facts interned by a selection: the `readDeclarationIds` result and the
   * `readEffectiveSchema` result for `selections` and `kinds`. Kind: de-duplication mark.
   */
  schemas: WeakMap<readonly ContributionInput[], {
    readonly schema: EffectiveSchema;
    readonly declarationIds: readonly number[];
  }>;
  /**
   * The reading each record last installed, compared by identity with the next one (`Reading`'s identity promise in
   * `Calculator`). Kind: rule state.
   */
  readonly readings: Map<OccurrenceRef, Reading>;
}
