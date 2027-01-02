import { derivedOrderScenes } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/scenes/derivedOrder';
import { eventRuleScenes } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/scenes/eventRules';
import { fillScenes } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/scenes/fills';
import { settlementScenes } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/scenes/settlement';
import { supportLimitScenes } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/scenes/supportLimits';
import type { BoundaryScene } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/types';

/** The catalog areas the requirement sheet takes scenes from. */
const CATALOG: readonly BoundaryScene[] = [
  ...settlementScenes,
  ...fillScenes,
  ...derivedOrderScenes,
  ...eventRuleScenes,
  ...supportLimitScenes,
];

/**
 * Take a scene from the boundary catalog, which stays its only home.
 * @param id - The catalog id
 * @returns The scene; throws when the catalog has no scene with that id, so a renamed scene cannot drop a line silently
 */
export const findCatalogScene = (id: string): BoundaryScene => {
  const scene = CATALOG.find((entry) => entry.id === id);
  if (!scene) throw new Error(`no boundary scene ${id}`);
  return scene;
};
