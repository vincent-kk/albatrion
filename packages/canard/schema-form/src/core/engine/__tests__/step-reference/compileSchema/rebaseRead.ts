/**
 * Express a relative read from the declaration's target occurrence.
 * @param read - Pointer or context token from the original expression.
 * @param climb - Number of enclosing fields between target and original host.
 * @returns Read spelt at the target; absolute and context reads keep their origin.
 */
export function rebaseRead(read: string, climb: number): string {
  if (
    climb === 0 ||
    read === '@' ||
    read.startsWith('/') ||
    read.startsWith('#')
  )
    return read;
  return '../'.repeat(climb) + read;
}
