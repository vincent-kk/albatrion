import type { BlueprintNode } from '../../../blueprint';
import type { FieldPath } from '../../types/address';
import { readStorageEntries } from './readStorageEntries';

/**
 * Traverse only the authored routes to a concrete storage address.
 * @param root - Form's analyzed template
 * @param path - Address with distinct named and positional tokens
 * @returns Potential layouts at the address in authored order
 */
export function readStorageTemplates(
  root: BlueprintNode,
  path: FieldPath,
): readonly BlueprintNode[] {
  let templates: readonly BlueprintNode[] = [root];
  for (const token of path)
    templates = readStorageEntries(templates, token).map(({ node }) => node);
  return templates;
}
