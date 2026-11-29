import type { BoundaryScene } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/types';

/**
 * One line of the settlement requirement sheet: an acceptance or evaluation line and the scene that checks it.
 * The scene's boundary state carries the sheet state: `expected` is `holds` (every mode reads the required readings),
 * `known` is `open` (every mode reads today's exact readings, which differ from the required ones in `expected`).
 */
export interface RequirementEntry {
  /** The line the scene checks, as the acceptance sheet or the evaluation names it (`X2`, `M5`, `chain mixed 26`). */
  line: string;
  /** The scene; a scene the boundary catalog already holds is taken from it by id, never copied. */
  scene: BoundaryScene;
}
