import type { EngineState } from '../../../../structures/state/types/engineState';
import type { InputEntry } from '../types/inputEntry';

/**
 * Take what an input can change outside the journal, before the input starts.
 * @param engineState - The engine state; read only.
 * @returns The entry `discardInput` restores. Its cost follows the carried work lists, not the form.
 */
export function captureInputEntry({ context, state }: EngineState): InputEntry {
  return {
    context,
    mounted: state?.operation
      ? {
          operation: state.operation,
          length: state.kind.length,
          loadData: state.loadData,
          hasReceivedData: state.hasReceivedData,
          pendingRules: [...state.pendingRules],
          liveCount: state.liveCount,
        }
      : undefined,
  };
}
