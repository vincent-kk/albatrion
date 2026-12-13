// Frozen from 5d8267fd8 for the independent Solve oracle.
import {
  JSONPointer,
  readFormattedPointerSegment,
  resolvePointer,
} from '@/schema-form/helpers/jsonPointer';

import { isCanonicalArrayIndex } from '../../../../../../../../utils/paths/isCanonicalArrayIndex';

/**
 * Visit the positions occupied by a canonical pointer under its trimmed ancestors.
 * @param pointer - Encoded address, with slashes only at segment boundaries
 * @param hosts - Hosts with an enabled range of interest
 * @param listener - Receives the matching host and its inclusive numeric position
 */
export function visitArrayPositions(
  pointer: string,
  hosts: { readonly size: number; has(host: string): boolean },
  listener: (host: string, position: number) => void,
): void {
  if (hosts.size === 0) return;
  let child = pointer;
  while (child.length > 0) {
    const host = resolvePointer(child, JSONPointer.Parent);
    if (hosts.has(host)) {
      const segment = readFormattedPointerSegment(child, -1);
      if (segment !== undefined && isCanonicalArrayIndex(segment))
        listener(host, Number(segment));
    }
    child = host;
  }
}
