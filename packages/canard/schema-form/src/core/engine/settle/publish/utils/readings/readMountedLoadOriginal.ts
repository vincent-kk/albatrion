import type { FieldNodeRecord } from '../../../../record';
import { readLoadOrigin } from '../../../utils/readings/readLoadOrigin';
import { SettlementRecord } from '../../../utils/modelState/SettlementRecord';
import { PublishedLoadData } from './PublishedLoadData';
import { getLoadValue } from './getLoadValue';
import { readLoadSegments } from './readLoadSegments';

/**
 * Read the load original at a mounted record's current address.
 * @param node - Mounted or prepared record, with detached reads handled by its caller.
 * @returns The exact original value, including absence.
 */
export function readMountedLoadOriginal<Self extends FieldNodeRecord<Self>>(
  node: Self,
): unknown {
  const record = node.runtime.settlementState;
  if (!(record instanceof SettlementRecord))
    return getLoadValue(
      node.runtime.loadSnapshot,
      node.path,
      readLoadSegments(node),
    );
  const { loadSnapshot, originalLayout, baseline, diagnostic } = record.state;
  const instance = record.instances.get(node);
  const path =
    instance === undefined
      ? undefined
      : (diagnostic?.fields.get(instance) ?? baseline.fields.get(instance))
          ?.path;
  if (path) return readLoadOrigin(loadSnapshot, originalLayout, path).value;
  const data = originalLayout
    ? new PublishedLoadData(loadSnapshot, originalLayout)
    : loadSnapshot;
  return getLoadValue(data, node.path, readLoadSegments(node));
}
