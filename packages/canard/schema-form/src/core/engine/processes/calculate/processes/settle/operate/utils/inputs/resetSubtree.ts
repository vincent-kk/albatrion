import {
  OPERATION_REPORT_RECURSIVE_SHAPE,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import {
  REPORT_SOURCE_RECURSIVE,
} from '@/schema-form/core/engine/processes/calculate/structures/state/constants/reportSource';

import { markReportSource } from '../../../utils/reports/markReportSource';
import { commit } from '../../../commit';
import type { Form } from '../../../../../structures/state/types/form';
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
 * @param form - The mounted form; its journal, error and change lists are reset for the operation, and `form.loading`
 * holds for its duration.
 * @param id - The occurrence whose subtree is reset; the root (0) resets the whole form.
 * @param manual - Whether automatic writes (formulas, defaults, injections) are held off for this reset (MODEL
 * "Automatic writes off": each input uses its own override or the form default). Omitted by `load`, which sets
 * `form.manual` for its own load before it resets the root.
 * @param context - The context supplied by a whole-form load, if present.
 * @param loadRefusal - The first truncated address from a caller's load, when applicable.
 */
export function resetSubtree(form: Form, id: number, manual?: boolean, context?: Readonly<Record<string, unknown>>, loadRefusal?: string) {
  if (!form.live[id] && id !== 0) return;
  beginOperation(form);
  if (context) installContext(form, context);
  if (loadRefusal !== undefined) {
    form.recursiveInputRefusal = { kind: OPERATION_REPORT_RECURSIVE_SHAPE, path: loadRefusal };
    markReportSource(form, REPORT_SOURCE_RECURSIVE);
  }
  if (manual !== undefined) form.manual = manual;
  form.loading = true;
  createContainers(form, id);
  installInitial(form, id, readOriginal(form, id));
  reliveItems(form, id);
  const scope = collectResetScope(form, id);
  form.installMark = form.journalKind.length;
  primeResetScope(form, scope);
  settle(form, form.graph.contractGates ? scope : undefined);
  commit(form, id);
  for (const occurrence of scope) form.initialHeld[occurrence] = false;
  form.loading = false;
  if (manual !== undefined) form.manual = false;
  form.protectedSlots.clear();
  form.loadInitial?.clear();
}
