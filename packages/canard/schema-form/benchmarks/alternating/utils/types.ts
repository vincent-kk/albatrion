import type { scenarios } from '../../../src/core/engine/__tests__/scale-table/fixtures/scenarios/scenarios';
import type { ScenarioEngine } from '../../../src/core/engine/__tests__/scale-table/fixtures/scenarios/types';

/** Named input bundle selected by the CLI. */
export type ArmInput = { name: string; path: string };

/** Bundle metadata and the adapter used for its samples. */
export type Arm = ArmInput & { sha256: string; engine: ScenarioEngine };

/** One of the shared operations and the size at which to time it. */
export type Selection = { scenario: keyof typeof scenarios; size: number };
