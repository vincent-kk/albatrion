import { isCanonicalArrayIndex } from '../../../../../utils/paths/isCanonicalArrayIndex';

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
  let separator = pointer.indexOf('/');
  while (separator >= 0) {
    const next = pointer.indexOf('/', separator + 1);
    const host = pointer.slice(0, separator);
    if (hosts.has(host)) {
      const segment = pointer.slice(separator + 1, next < 0 ? undefined : next);
      if (isCanonicalArrayIndex(segment)) listener(host, Number(segment));
    }
    separator = next;
  }
}
