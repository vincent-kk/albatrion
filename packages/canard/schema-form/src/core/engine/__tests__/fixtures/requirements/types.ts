import type { BoundaryScene } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/types';

/**
 * One line of the settlement requirement sheet: a behavior name and the scene that checks it.
 * The scene's boundary state carries the sheet state: `expected` is `holds` (every mode reads the required readings),
 * `known` is `open` (every mode reads today's exact readings, which differ from the required ones in `expected`).
 */
export interface RequirementEntry {
  /** Names the requirement the scene checks, such as `derived-order/chain-reads-round-start-value`. */
  line: string;
  /** The scene; a scene the boundary catalog already holds is taken from it by id, never copied. */
  scene: BoundaryScene;
}
