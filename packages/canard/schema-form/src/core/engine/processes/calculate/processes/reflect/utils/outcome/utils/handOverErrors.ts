import type { FieldNodeRecord } from '../../../../../../../structures/record';
import { renameKeys } from './handOverErrors/renameKeys';
import { renameMembers } from './handOverErrors/renameMembers';

/**
 * Hand over every list and note about errors that is kept by record: external and validator errors, what each contributed
 * to the form's list, what the `errors` of the form assigned, and the open requests. The lists stay the same objects, so
 * the form's list does not change.
 * @param runtime - The root's runtime, whose tables name the new records afterwards
 * @param successors - The new record of each ended one whose field goes on
 */
export function handOverErrors<Self extends FieldNodeRecord<Self>>(
  runtime: Self['runtime'],
  successors: ReadonlyMap<unknown, Self>,
): void {
  renameKeys(runtime.nodeErrors, successors);
  renameKeys(runtime.externalContributions, successors);
  renameKeys(runtime.formExternalErrorGroups, successors);
  renameKeys(runtime.unboundExternalErrors, successors);
  renameKeys(runtime.validationErrors, successors);
  renameKeys(runtime.unboundValidationErrors, successors);
  renameMembers(runtime.pendingExternalErrorNodes, successors);
  renameMembers(runtime.validationTargets, successors);
  renameMembers(runtime.validationPendingTargets, successors);
}
