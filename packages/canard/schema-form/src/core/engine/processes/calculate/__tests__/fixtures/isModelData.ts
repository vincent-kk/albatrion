import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type { ModelData } from '../../structures/contract/types/modelData';

/**
 * Recognize acyclic authored configuration or context data without calling any leaves.
 * @param data - Plain data at the semantic boundary
 * @returns Whether every reachable member is a modeled scalar, function or plain container
 */
export function isModelData(data: unknown): data is ModelData {
  if (
    data == null ||
    typeof data === 'function' ||
    typeof data === 'string' ||
    typeof data === 'number' ||
    typeof data === 'boolean'
  )
    return true;
  if (isArray(data)) return data.every(isModelData);
  return isPlainObject(data) && Object.values(data).every(isModelData);
}
