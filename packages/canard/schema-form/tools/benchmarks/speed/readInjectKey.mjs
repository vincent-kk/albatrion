import assert from 'node:assert/strict';

/**
 * Name the `controls` key that declares an injection handler in one built bundle.
 * The pinned base was built while the key was still `injectTo`, and `controls` refuses unknown keys.
 * @param source - Text of the built bundle, whose reserved key table is kept unminified.
 * @returns The key that bundle accepts.
 * @throws When the bundle does not declare exactly one of the two spellings.
 */
export function readInjectKey(source) {
  const keys = [...source.matchAll(/^\s*(inject|injectTo): \{$/gm)];
  assert.equal(keys.length, 1, 'Expected one injection key declaration');
  return keys[0][1];
}
