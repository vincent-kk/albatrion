/**
 * Find a condition host in the occurrence with the indicated data depth.
 * @param target - Concrete or wildcard field address.
 * @param climb - Number of enclosing fields to the condition's host.
 * @returns Canonical address of the enclosing host.
 */
export function ancestorAddress(target: string, climb: number): string {
  const parts = target.split('/');
  return parts.slice(0, Math.max(1, parts.length - climb)).join('/');
}
