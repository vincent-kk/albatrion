import {
  parsePointerSegments,
  readFormattedPointerSegment,
} from '@/schema-form/helpers/jsonPointer';

import type { OrderedContributions } from '../recipes/OrderedContributions';
import type { PointerPositions } from './objectRoutes';

/** Stable numeric output and exact repair routes of a positional layout. */
export interface ArrayRoutes {
  /** Last contribution at each numeric input position. */
  readonly positions: Pick<ReadonlyMap<number, number>, 'get'>;
  /** All candidates, including alternate named contributions at the same pointer. */
  readonly pointerPositions: PointerPositions;
}

/**
 * Map typed array positions to contribution order for all versions of one layout.
 * @param contributions - Named and positioned candidates in canonical order
 * @param pointer - Parent pointer before appending the current position
 * @returns The last contribution at each numeric position
 */
export function indexArrayRoutes(
  contributions: OrderedContributions,
  pointer: string,
): ArrayRoutes {
  const positions = new Map<number, number>();
  const pointerPositions = new Map<string | undefined, number[]>();
  const depth = parsePointerSegments(pointer).length;
  let ordinal = 0;
  for (const child of contributions.fields()) {
    const position = child.source.path.at(-1);
    if (typeof position === 'number') positions.set(position, ordinal);
    const token = readFormattedPointerSegment(child.pointer, depth);
    const matches = pointerPositions.get(token);
    if (matches) matches.push(ordinal);
    else pointerPositions.set(token, [ordinal]);
    ordinal++;
  }
  return { positions, pointerPositions };
}
