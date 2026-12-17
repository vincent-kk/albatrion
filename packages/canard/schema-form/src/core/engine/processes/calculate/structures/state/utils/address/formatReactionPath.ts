import {
  JSONPointer as $,
  formatSegment,
} from '@/schema-form/helpers/jsonPointer';

import type { ReactionPath } from '../../types/reactionLineage';

/**
 * Format a typed occurrence address in the public pointer grammar.
 * @param path - The root-relative occurrence address, with literal property names.
 * @returns The canonical pointer, empty for root.
 */
export function formatReactionPath(path: ReactionPath): string {
  return path.length
    ? $.Separator +
        path.map((step) => formatSegment(String(step))).join($.Separator)
    : $.Root;
}
