import type { RefObject } from 'react';

/**
 * Apply an own-emission request at the boundary where deferral ends.
 * @param generation - Input's last applied generation.
 * @param requestedGeneration - Current generation carrying the own request.
 */
export function applyOwnInputRefresh(
  generation: RefObject<number>,
  requestedGeneration: number,
): void {
  generation.current = requestedGeneration;
}
