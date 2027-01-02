import type { Schema } from '../../../types';
import { strategyPropertyOverlay } from './strategyPropertyOverlay';
import { flag } from './strategySchemas';

/**
 * Select an opaque property while the close flag holds.
 * @param container - Base property declaration that can branch.
 * @param otherProperties - Optional sibling declarations.
 * @param overlays - Additional root fragments.
 * @returns Whole form with a same-type strategy edge at p.
 */
export function strategySwitchSchema(
  container: Schema,
  otherProperties?: Readonly<Record<string, Schema>>,
  overlays: readonly Schema[] = [],
): Schema {
  return {
    type: 'object',
    properties: { close: flag, p: container, ...otherProperties },
    allOf: [
      strategyPropertyOverlay('./close', { options: { terminal: true } }),
      ...overlays,
    ],
  };
}
