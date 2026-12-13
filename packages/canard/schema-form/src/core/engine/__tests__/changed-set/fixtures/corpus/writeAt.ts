import type { WriteOption } from '../../../../types/value';
import type { CorpusRoot, CorpusStep } from './types';

/**
 * Locate a mounted node or fail the scene, so a missing address is never a silent no-op.
 * @param root - Mounted corpus root
 * @param path - Absolute pointer
 * @returns The live node at the address
 * @throws When the form has no live node there
 */
export function requireAt(root: CorpusRoot, path: string): CorpusRoot {
  const node = path === '' ? root : root.find(path);
  if (!node) throw new Error(`Corpus field is not mounted: ${path}`);
  return node;
}

/**
 * A step that writes one address.
 * @param path - Absolute pointer, '' for the root
 * @param value - Written input
 * @param option - Write option, the default replace when absent
 * @returns A labelled corpus step
 */
export function writeAt(
  path: string,
  value: unknown,
  option?: WriteOption,
): CorpusStep {
  return [
    `${path || '/'} <- ${JSON.stringify(value)}${option === undefined ? '' : ` option ${option}`}`,
    (root) => requireAt(root, path).setValue(value, option),
  ];
}
