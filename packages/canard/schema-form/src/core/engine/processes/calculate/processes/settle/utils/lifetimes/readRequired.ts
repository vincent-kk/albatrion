import { OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import type { EngineState } from '../../../../structures/state/types/engineState';
import type { Form } from '../../../../structures/state/types/form';

/**
 * Read required from the parent binding of an expanded property root (MODEL 114).
 * @param state - The engine's field facts.
 * @param form - The currently bound occurrence tree.
 * @param id - The field being published.
 * @param fallback - The field's own compiled required mark.
 * @returns The binding's required mark.
 */
export function readRequired(state: EngineState, form: Form, id: number, fallback: boolean): boolean {
  if (!form.graph.hasRecursiveLayout || form.local[id] !== 0) return fallback;
  const parent = form.parent[id];
  if (form.kind[parent] !== OBJECT) return fallback;
  const owner = form.template[parent];
  const name = form.template[id].key[0];
  const local = owner.childByKey[form.local[parent]]?.get(name)?.[0];
  return local === undefined ? fallback : state.compiled.facts.get(owner)![local].isRequired;
}
