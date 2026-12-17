import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { isArray } from '@winglet/common-utils/filter';

import {
  PATH_INDEX_MODE_PATH,
} from '@/schema-form/core/engine/foundations/constants/cacheKey';

/**
 * Decode a key once when it enters a managed store.
 * @param key - Native store key in the selected identity format
 * @param mode - Absolute path, path/kind tuple, or source/target rule tuple
 * @returns Distinct occurrence paths addressed by this key
 */
export const getStoreKeyPaths = (
  key: string,
  mode: 'path' | 'pair' | 'rule',
): readonly string[] => {
  if (mode === PATH_INDEX_MODE_PATH) return [key];
  const parts: unknown = JSON.parse(key);
  if (!isArray(parts) || typeof parts[0] !== 'string') return EMPTY_ARRAY;
  return mode === 'rule' &&
    typeof parts[5] === 'string' &&
    parts[5] !== parts[0]
    ? [parts[0], parts[5]]
    : [parts[0]];
};
