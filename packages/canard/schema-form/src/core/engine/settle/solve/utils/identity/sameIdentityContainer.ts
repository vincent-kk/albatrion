import type { SchemaTypeName } from '../../../../types/schemaType';
import type { FieldPath } from '../../../types/address';

/**
 * Rule I2: decide whether a stored rank, type list or path can stand for another, testing the same object first and
 * its elements second. Only these three flat containers of primitives are accepted, so no record or array of user
 * data is ever compared element by element here. Used where a step decides whether to redo work: the checkpoint
 * branch's current-rank decision (readCheckpointBranch), the borrowed reading's type reuse (readBorrowedPublishedField)
 * and the path marks of CandidateProjection and seedChangedReaders. CheckpointRow.bindNativeInputs and
 * readNativePublicationInputs keep the reference test: they record the very object the projection produced.
 * @param before - The stored container, absent when nothing is stored
 * @param after - The container the current step produced, absent when it has none
 * @returns True when both are the same object, or both are present with equal length and identical elements.
 */
export function sameIdentityContainer(before: readonly number[] | undefined, after: readonly number[] | undefined): boolean;
export function sameIdentityContainer(
  before: readonly SchemaTypeName[] | undefined, after: readonly SchemaTypeName[] | undefined,
): boolean;
export function sameIdentityContainer(before: FieldPath | undefined, after: FieldPath | undefined): boolean;
export function sameIdentityContainer(before: FieldPath | undefined, after: FieldPath | undefined): boolean {
  if (before === after) return true;
  if (before === undefined || after === undefined || before.length !== after.length) return false;
  for (let index = 0; index < before.length; index++) if (before[index] !== after[index]) return false;
  return true;
}
