import { ARRAY, OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';

/**
 * Choose the default route of a container that declares both layouts (MODEL 112, 268).
 * @param edge - The mixed container's declaration layout.
 * @returns The route used before the container has a compatible source.
 */
export function readStorageKind(edge: EdgeInput): number {
  return edge.layout().properties.length ? OBJECT : ARRAY;
}
