import {
  FIELD_RECORD_RUNTIME,
} from '@/schema-form/core/engine/foundations/constants/fieldRecordProperty';

import { FieldNodeEventType, queueNonSettleEvent } from '../../../../../../structures/record';
import type { FieldNodeRecord } from '../../../../../../structures/record';
import { readFieldNodeUnboundErrors } from '../../../../../validation';

/** Owners whose held issue lists changed when the array shape changed. */
export interface ValidationIssueMoves<Self> {
  /** Own-list keys, which may include stale occurrences. */
  readonly own: ReadonlySet<unknown>;
  /** Live owners of rewritten unbound validator issues. */
  readonly unbound?: ReadonlySet<Self>;
}


/**
 * Announce held validator issues that an array move rewrote, so `onValidate` and error readers see the new paths.
 * @param root - Live form root owning the rewritten stores
 * @param owners - Held-list owners from settlement; keys of other trees are skipped
 * @returns Nothing; unbound, own and global error events join the next non-settlement wave
 */
export const queueValidationIssueMoves = <Self extends FieldNodeRecord<Self>>(
  root: Self,
  owners: ValidationIssueMoves<Self>,
): void => {
  const runtime = root.runtime;
  for (const owner of owners.own)
    if (isTreeNode<Self>(owner, runtime))
      queueNonSettleEvent(
        owner,
        FieldNodeEventType.UpdateError,
        runtime.validationErrors?.get(owner) ?? [],
      );
  if (owners.unbound)
    for (const owner of owners.unbound)
      queueNonSettleEvent(
        owner,
        FieldNodeEventType.UpdateUnboundError,
        readFieldNodeUnboundErrors(owner),
      );
  queueNonSettleEvent(
    root,
    FieldNodeEventType.UpdateGlobalError,
    runtime.globalErrors ?? [],
  );
};

/**
 * Narrow a held-list key to a record of this tree without an unchecked assertion.
 * @param candidate - Key of `runtime.validationErrors`
 * @param runtime - Runtime of the tree being announced
 * @returns Whether the key is a record owned by this runtime
 */
const isTreeNode = <Self extends FieldNodeRecord<Self>>(
  candidate: unknown,
  runtime: Self['runtime'],
): candidate is Self =>
  candidate !== null &&
  typeof candidate === 'object' &&
  Reflect.get(candidate, FIELD_RECORD_RUNTIME) === runtime;
