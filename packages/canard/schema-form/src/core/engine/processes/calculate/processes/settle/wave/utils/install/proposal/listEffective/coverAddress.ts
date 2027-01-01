/** The addresses written so far, as one tree of names. */
export interface CoveredNames {
  /** The addresses that go on from here, by their next name. */
  readonly below: Map<string, CoveredNames>;
  /** Whether an address ends here. */
  isWritten: boolean;
}

/**
 * Add an address to the tree unless an address in it covers this one. Each name is looked up once.
 * @param root - The tree; gains the names up to the end of the address.
 * @param names - The names of the address. A position and a key of the same spelling are the same name.
 * @returns False when an address at or above this one is in the tree already.
 */
export function coverAddress(
  root: CoveredNames,
  names: readonly (string | number)[],
): boolean {
  let at = root;
  for (const each of names) {
    if (at.isWritten) return false;
    const name = String(each);
    let next = at.below.get(name);
    if (!next)
      at.below.set(name, (next = { below: new Map(), isWritten: false }));
    at = next;
  }
  if (at.isWritten) return false;
  at.isWritten = true;
  return true;
}
