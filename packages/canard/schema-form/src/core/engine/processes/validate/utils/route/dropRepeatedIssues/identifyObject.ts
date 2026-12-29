/** One number for each object asked about, held as long as the object. */
const identities = new WeakMap<object, string>();
let nextIdentity = 0;

/**
 * Name an object by its identity.
 * @param value - Any object
 * @returns The same text for the same object, and another for every other one
 */
export const identifyObject = (value: object): string => {
  let identity = identities.get(value);
  if (identity === undefined) {
    identity = '@' + nextIdentity++;
    identities.set(value, identity);
  }
  return identity;
};
