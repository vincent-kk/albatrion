import type { EffectiveSchema } from '../../../blueprint';
import type { FieldNodeRecord } from '../../../record';
import type { OccurrenceRef, Reading } from '../../types/engineContract/formEngine';
import type { ContributionInput, EdgeInput } from '../../types/engineContract/formInput';

/** The records of one root served by a contract engine, and the publisher's memos of product lookups. */
export interface RecordBinding<Self extends FieldNodeRecord<Self>> {
  /** The record bound to each live lifetime. Kind: instance structure. */
  readonly records: Map<OccurrenceRef, Self>;
  /** The lifetime each bound record publishes. Kind: instance structure. */
  readonly refs: WeakMap<Self, OccurrenceRef>;
  /** `describeSchema` result by edge, with the selections and kinds it was described for. Kind: de-duplication mark. */
  readonly schemas: WeakMap<EdgeInput, { readonly selections: readonly ContributionInput[]; readonly kinds: readonly unknown[]; readonly schema: EffectiveSchema }>;
  /** `readDeclarationIds` result by selection list. Kind: de-duplication mark. */
  readonly declarationIds: WeakMap<readonly ContributionInput[], readonly number[]>;
  /** The reading each record last installed, compared by identity with the next one (correction I1). Kind: rule state. */
  readonly readings: Map<OccurrenceRef, Reading>;
}
