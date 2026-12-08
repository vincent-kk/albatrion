import type { BorrowChoice, BorrowPart } from './composition';

/**
 * Reuse one drawn part as a homogeneous item or as a single fixed tuple position.
 * @param path - Array address
 * @param child - Feature drawn at the first item address
 * @param tuple - Whether the item schema is tied to its ordinal
 * @param pick - Stream for length and operation selection
 * @returns An array and edits on its live item and outer membership
 */
export function createBorrowArrayPlacement(path: string, child: BorrowPart, tuple: boolean, pick: BorrowChoice): BorrowPart {
  const length = pick(5);
  // Preserve the stateful item at zero. An empty array can install it and a clear can retire it.
  let populated = length > 0;
  let size = length;
  const resetState = () => { populated = length > 0; size = length; child.resetState?.(); };
  const memberEdit = () => {
    const supplied = () => structuredClone(child.value);
    if (!populated) {
      populated = true;
      size = 1;
      child.resetState?.();
      return [{ kind: 'push', path, value: supplied() }] as const;
    }
    switch (pick(size > 2 ? 8 : 6)) {
      case 0: size++; return [{ kind: 'insert', path, index: 1 + pick(size - 1), value: supplied() }] as const;
      case 1: size++; return [{ kind: 'push', path, value: supplied() }] as const;
      case 2: if (size > 1) { size--; return [{ kind: 'pop', path }] as const; } break;
      case 3: if (size > 1) return [{ kind: 'update', path, index: size - 1, value: supplied() }] as const; break;
      case 4: case 6: case 7: if (size > 2) return [{ kind: 'move', path, from: size - 1, to: 1 }] as const; break;
      case 5: if (!tuple) { size = 0; populated = false; return [{ kind: 'clear', path }] as const; } break;
    }
    child.resetState?.();
    return [{ kind: 'update', path, index: 0, value: supplied() }] as const;
  };
  return {
    schema: tuple ? { type: 'array', prefixItems: [child.schema] } : { type: 'array', items: child.schema },
    value: Array.from({ length }, () => structuredClone(child.value)),
    features: ['nested containers', ...child.features], drawn: child.drawn,
    placements: [...child.placements ?? [], { location: 'item', features: child.drawn ?? [] }],
    observePaths: child.observePaths,
    actions: [memberEdit, ...child.actions.map(action => () => populated ? action() : [])],
    resetState,
  };
}
