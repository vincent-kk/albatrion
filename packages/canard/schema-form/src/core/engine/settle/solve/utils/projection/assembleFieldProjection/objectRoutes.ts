import {
  parsePointerSegments,
  readFormattedPointerSegment,
} from '@/schema-form/helpers/jsonPointer';

import type { BlueprintChildEntry } from '../../../../../blueprint';
import type { ProjectedField } from '../../../types/projectedField';

/** Keyed view of authored positions without requiring an enumerated index. */
export type PointerPositions = Pick<ReadonlyMap<string | undefined, readonly number[]>, 'get' | 'has'>;

/** Named coordinates shared by versions of the same ordered child bindings. */
export interface ObjectRoutes {
  /** All authored keys are owned even if there is no active child at the key. */
  readonly declared: Pick<ReadonlySet<string>, 'has'>;
  /** Supplemental keys that the explicit order allows to be emitted. */
  readonly priority: ReadonlySet<string>;
  /** Child candidates at each key in contribution order. */
  readonly positions: Pick<ReadonlyMap<string, readonly number[]>, 'get'>;
  /** Pointer-token positions, including dormant and alternate positions. */
  readonly pointerPositions: PointerPositions;
}

/**
 * Index actual named contribution positions for scalar reads.
 * @param entries - All names owned by this selection
 * @param children - Ordered projected bindings, including dormant names
 * @param order - Selected explicit property order
 * @param pointer - Pointer of the parent of these contributions
 * @returns Coordinates unaffected by new values or states of these bindings
 */
export function indexObjectRoutes(
  entries: readonly BlueprintChildEntry[],
  children: Iterable<ProjectedField>,
  order: readonly string[],
  pointer: string,
): ObjectRoutes {
  const positions = new Map<string, number[]>();
  const pointerPositions = new Map<string | undefined, number[]>();
  const depth = parsePointerSegments(pointer).length;
  let ordinal = 0;
  for (const child of children) {
    const position = ordinal++;
    const token = readFormattedPointerSegment(child.pointer, depth);
    const matches = pointerPositions.get(token);
    if (matches) matches.push(position);
    else pointerPositions.set(token, [position]);
    const name = child.source.path.at(-1);
    if (typeof name !== 'string') continue;
    const current = positions.get(name);
    if (current) current.push(position);
    else positions.set(name, [position]);
  }
  return {
    declared: new Set(entries.map(({ name }) => name)),
    priority: new Set(order),
    positions,
    pointerPositions,
  };
}
