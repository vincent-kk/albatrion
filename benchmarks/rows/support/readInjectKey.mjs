import { readFileSync } from 'node:fs';

/**
 * Name the `controls` key that declares an injection handler in the measured tree.
 * The baseline tree was built while the key was still `injectTo`, and `controls` refuses unknown keys.
 * @returns The key the tree's built `@canard/schema-form` accepts.
 * @throws When the bundle does not declare exactly one of the two spellings.
 */
export function readInjectKey() {
  const source = readFileSync(new URL(import.meta.resolve('@canard/schema-form')), 'utf8');
  const keys = [...source.matchAll(/^\s*(inject|injectTo): \{$/gm)];
  if (keys.length !== 1) throw new Error('Expected one injection key declaration');
  return keys[0][1];
}
