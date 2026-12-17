import {
  OPERATION_REPORT_RECURSIVE_SHAPE,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import {
  REPORT_SOURCE_RECURSIVE,
} from '@/schema-form/core/engine/processes/calculate/structures/state/constants/reportSource';

import { markReportSource } from '../../../utils/reports/markReportSource';
import { commit } from '../../../commit';
import type { State } from '../../../../../structures/state/types/state';
import { createContainers } from '../../../utils/install/createContainers';
import { installInitial } from '../../../utils/instances/installInitial';
import { reliveItems } from '../../../utils/presence/reliveItems';
import { readOriginal } from '../../../../../structures/state/utils/readings/readOriginal';
import { primeResetScope } from './resetSubtree/primeResetScope';
import { collectResetScope } from './resetSubtree/collectResetScope';
import { installContext } from './installContext';
import { settle } from '../settle';
import { beginOperation } from '../writes/beginOperation';

/**
 * Reset a subtree: load the target's original data into its scope as one operation that is settled and committed;
 * every live field there appears. A whole-form load installs its sources even while the root is inactive.
 * @param state - The mounted state; its journal, error and change lists are reset for the operation, and `state.loading`
 * holds for its duration.
 * @param id - The occurrence whose subtree is reset; the root (0) resets the whole form.
 * @param manual - Whether automatic writes (formulas, defaults, injections) are held off for this reset (MODEL
 * "Automatic writes off": each input uses its own override or the form default). Omitted by `load`, which sets
 * `state.manual` for its own load before it resets the root.
 * @param context - The context supplied by a whole-form load, if present.
 * @param loadRefusal - The first truncated address from a caller's load, when applicable.
 */
export function resetSubtree(state: State, id: number, manual?: boolean, context?: Readonly<Record<string, unknown>>, loadRefusal?: string) {
  if (!state.live[id] && id !== 0) return;
  beginOperation(state);
  if (context) installContext(state, context);
  if (loadRefusal !== undefined) {
    state.recursiveInputRefusal = { kind: OPERATION_REPORT_RECURSIVE_SHAPE, path: loadRefusal };
    markReportSource(state, REPORT_SOURCE_RECURSIVE);
  }
  if (manual !== undefined) state.manual = manual;
  state.loading = true;
  createContainers(state, id);
  installInitial(state, id, readOriginal(state, id));
  reliveItems(state, id);
  const scope = collectResetScope(state, id);
  state.installMark = state.journalKind.length;
  primeResetScope(state, scope);
  settle(state, state.graph.contractGates ? scope : undefined);
  commit(state, id);
  for (const occurrence of scope) state.initialHeld[occurrence] = false;
  state.loading = false;
  if (manual !== undefined) state.manual = false;
  state.protectedSlots.clear();
  state.loadInitial?.clear();
}
