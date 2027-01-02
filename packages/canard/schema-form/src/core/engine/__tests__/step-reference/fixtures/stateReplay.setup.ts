import type { Schema, State, Switches } from '../types';

/**
 * Read the whole state, including the last readings retained for failure recovery.
 * @param schema - Ordered declarations and their options.
 * @param switches - Execution policy supplied by the caller.
 * @param state - Effective persistent input to the next operation.
 * @returns Observable whole state before the next operation.
 */
export function wholeState(schema: Schema, switches: Switches, state: State) {
  return {
    schema,
    switches,
    context: state.failedReadings
      ? {
          requested: state.context,
          committed: state.committedCallbacks?.context,
        }
      : state.context,
    load: state.loadSnapshot,
    arrayOrigins: state.arrayOrigins,
    sources: state.sources,
    memory: { ...state.memory, failedReadings: state.failedReadings },
    commit: state.committed,
    callbackSchemas: state.committedCallbacks?.schemas,
    nextInstance: state.nextInstance,
  };
}
