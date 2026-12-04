import type { BlueprintChildEntry } from '../../../../../blueprint';
import type { ProjectedField } from '../../../types/projectedField';

/** Named coordinates shared by versions of the same ordered child bindings. */
export interface ObjectRoutes {
  /** All authored keys are owned even if there is no active child at the key. */
  readonly declared: ReadonlySet<string>;
  /** Supplemental keys that the explicit order allows to be emitted. */
  readonly priority: ReadonlySet<string>;
  /** Child candidates at each key in contribution order. */
  readonly positions: ReadonlyMap<string, readonly number[]>;
}

/**
 * Index actual named contribution positions for scalar reads.
 * @param entries - All names owned by this selection
 * @param children - Ordered projected bindings, including dormant names
 * @param order - Selected explicit property order
 * @returns Coordinates unaffected by new values or states of these bindings
 */
export function indexObjectRoutes(
  entries: readonly BlueprintChildEntry[],
  children: readonly ProjectedField[],
  order: readonly string[],
): ObjectRoutes {
  const positions = new Map<string, number[]>();
  for (const [position, child] of children.entries()) {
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
  };
}
