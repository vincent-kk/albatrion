// Unit H3: whether a new engine's published readings are a diagnostic endpoint, from its settled outcomes, observed at
// `operate` (harness/follow/engineObservers.mts). The observer is registered when this module loads, which is when a
// test file imports the swapped fixtures, before any of its forms mounts.
import { observeEngineOperations } from '../follow/engineObservers.mts';
import type { FormEngine } from '../../settle/types/engineContract/formEngine.ts';

const diagnostic = new WeakMap<FormEngine, boolean>();

observeEngineOperations((engine) => (outcome) => {
  if (outcome.kind !== 'settled' || outcome.boundary === 'none') return;
  diagnostic.set(engine, outcome.boundary === 'firstSolved' || outcome.boundary === 'callerOnly');
});

/**
 * Read whether the engine's last boundary that changed its readings shows a checkpoint other than `final`
 * (`SettledOutcome.boundary` `firstSolved` or `callerOnly`); a boundary `none` changes nothing and keeps the previous.
 * @param engine - A followed engine.
 * @returns True at a diagnostic endpoint; false before any such boundary
 */
export function isDiagnosticEndpoint(engine: FormEngine): boolean {
  return diagnostic.get(engine) ?? false;
}
