import type { FieldNodeRecord } from '../../../../record';
import type { WriteTarget } from '../../../types/write';
import { attachRecordSettlement } from '../state/attachRecordSettlement';
import { readRecordWriteTarget } from './readRecordWriteTarget';

/**
 * Address a held record by its lifetime, so the operation judges whether that lifetime is live.
 * @param node - Public record a caller holds, live or retired
 * @returns The record's lifetime when the mount has bound one, otherwise its committed path
 */
export function readHeldWriteTarget<Self extends FieldNodeRecord<Self>>(
  node: Self,
): WriteTarget {
  const instance = attachRecordSettlement(node.rootNode).instances.get(node);
  return instance === undefined
    ? readRecordWriteTarget(node.path)
    : { instance };
}
