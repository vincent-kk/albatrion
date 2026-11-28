import { FieldNodeEventType, queueNonSettleEvent } from '../../../../record';
import type { FieldNodeRecord } from '../../../../record';
import { readFieldNodeNestedValueErrors } from '../../../../validation';
import type { ValidationIssueMoves } from './rekeyValidationIssuePaths';

/**
 * Announce held validator issues that an array move rewrote, so `onValidate` and error readers see the new paths.
 * @param root - Live form root owning the rewritten stores
 * @param owners - Held-list owners from `rekeyValidationIssuePaths`; keys of other trees are skipped
 * @returns Nothing; nested, own and global error events join the next non-settlement wave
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
  if (owners.nested)
    for (const owner of owners.nested)
      queueNonSettleEvent(
        owner,
        FieldNodeEventType.UpdateNestedValueError,
        readFieldNodeNestedValueErrors(owner),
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
  Reflect.get(candidate, 'runtime') === runtime;
