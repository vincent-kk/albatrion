import type { FieldNodeRecord } from '../../../../../../structures/record';

/**
 * Read the current or final committed mismatch lamp for one reference.
 * @param node - Live occurrence or departed reference with frozen reads
 * @returns Whether its retained source value misses the effective accepted types
 */
export const readFieldNodeIsMisfit = <Self extends FieldNodeRecord<Self>>(
  node: Self,
): boolean =>
  node.isDetached
    ? (node.__detachedReads__?.isMisfit ?? false)
    : node.runtime.misfitPaths.has(node.path);
