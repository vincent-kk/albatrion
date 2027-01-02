import { isArray } from '@winglet/common-utils/filter';

import type { FieldNodeRecord } from '../../../../../../structures/record';

/**
 * Read an array node's current length without settling it.
 * @param node - Record whose length a push reports when the array does not grow
 * @returns Item count of a branch, length of a terminal's source array, or 0 for any other source
 */
export const readArrayLength = <Self extends FieldNodeRecord<Self>>(
  node: FieldNodeRecord<Self>,
): number => (isArray(node.source) ? node.source.length : node.__itemCount__);
