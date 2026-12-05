import { parsePointerSegment } from '@/schema-form/helpers/jsonPointer';

import type { ArrayRoutes } from '../../assembleFieldProjection/indexArrayRoutes';
import type { ObjectRoutes, PointerPositions } from '../../assembleFieldProjection/objectRoutes';
import type { CandidateBranch } from './candidateBranch';

/**
 * Address child contributions through the selected slot index.
 * @param branch - Ordered group that owns the current contributions
 * @param order - Supplemental object keys admitted by the selected output options
 * @returns Typed and pointer lookups with the same precedence as eager grouping
 */
export function readCheckpointRoutes(branch: CandidateBranch, order: readonly string[]): {
  objectRoutes?: ObjectRoutes;
  arrayRoutes?: ArrayRoutes;
} {
  const { ordinals, shape } = branch;
  const decodedPositions = new Map<string, readonly number[]>();
  const pointerPositions: PointerPositions = {
    get(token) {
      if (token === undefined) return undefined;
      const existing = decodedPositions.get(token);
      if (existing) return existing;
      const decoded = parsePointerSegment(token);
      if (typeof decoded !== 'string') return undefined;
      const named = ordinals.get(decoded);
      const numeric = Number(decoded);
      const position = Number.isInteger(numeric) && numeric >= 0 && String(numeric) === decoded
        ? ordinals.get(numeric) : undefined;
      const reached = named === undefined
        ? position === undefined ? undefined : [position]
        : position === undefined ? [named] : [named, position];
      if (reached) decodedPositions.set(token, reached);
      return reached;
    },
    has(token) { return this.get(token) !== undefined; },
  };
  return {
    objectRoutes: shape.isObjectBranch ? {
      declared: { has: (name) => ordinals.get(name) !== undefined },
      priority: new Set(order),
      positions: {
        get(name) {
          const ordinal = ordinals.get(name);
          return ordinal === undefined ? undefined : [ordinal];
        },
      },
      pointerPositions,
    } : undefined,
    arrayRoutes: shape.isArrayBranch ? {
      positions: ordinals,
      pointerPositions,
    } : undefined,
  };
}
