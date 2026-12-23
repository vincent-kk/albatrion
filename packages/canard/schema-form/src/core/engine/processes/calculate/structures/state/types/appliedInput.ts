import type { OperationInput } from '../../contract/types/calculator';

/** An input with its value known: `operate` calls an updater once and runs its result as a write. */
export type AppliedInput = Exclude<OperationInput, { kind: 'update' }>;
