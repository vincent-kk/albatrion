import { readParentPointerEnd } from '@/schema-form/helpers/jsonPointer';

import type { PublicationField } from './PublicationField';

/**
 * Resolve a published occurrence from captured native data at successive path owners.
 * @param root - Root assembly's closure-free children
 * @param pointer - Absolute address of the requested occurrence
 * @returns The observed value channels and selected metadata at that address.
 */
export function readPublicationField(
  root: ReadonlyMap<string, PublicationField> | undefined, pointer: string,
): PublicationField | undefined {
  const direct = root?.get(pointer);
  if (direct || !root) return direct;
  const prefixes: string[] = [];
  for (let end = pointer.length; end > 0;) {
    end = readParentPointerEnd(pointer, end);
    if (end) prefixes.push(pointer.slice(0, end));
  }
  let children: typeof root | undefined = root;
  for (let i = prefixes.length - 1; i >= 0 && children; i--)
    children = children.get(prefixes[i])?.live?.children;
  return children?.get(pointer);
}
