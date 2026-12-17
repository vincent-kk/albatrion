import type { Form } from '../../../../../structures/state/types/form';

/**
 * Hold the source of preceding originals while a load or reset installs its data.
 * @param form - The committed form before the next load.
 */
export function savePreviousOriginals(form: Form): void {
  if (!form.graph.contractGates) return;
  form.previousOriginals = { loadData: form.loadData, items: new Map() };
}
