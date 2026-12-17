import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../../structures/state/types/form';

/**
 * Initialize all layouts of an item whose instance starts at its representative occurrence.
 * @param form - The mounted form and the newly loaded source.
 * @param id - The item occurrence.
 * @param value - Its supplied portion.
 * @param withOriginal - Whether this initialization supplies a load original.
 * @param install - The ordinary initialization for each layout.
 */
export function installInitialTwinRoots(form: Form, id: number, value: unknown, withOriginal: boolean,
  install: (form: Form, field: number, value: unknown, withOriginal: boolean) => void): void {
  const map = form.instanceMap[id];
  if (id !== map[0] || form.kind[form.parent[id]] !== ARRAY) return;
  for (const twin of form.template[id].twinsAfter[0] ?? []) install(form, map[twin], value, withOriginal);
}
