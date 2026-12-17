import { OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../structures/state/types/form';
import { setWorkingContainerRoute } from '../cells/setWorkingContainerRoute';
import { readInstallKind } from '../../../../structures/state/utils/readings/readInstallKind';
import { retireUnionItems } from './retireUnionItems';

/**
 * Prepare the incoming source's branch before loading its portions (MODEL 84, 387).
 * @param form - The working form.
 * @param id - The occurrence receiving the load portion.
 * @param value - The input portion.
 * @returns The route that receives the load.
 */
export function prepareInitialRoute(form: Form, id: number, value: unknown): number {
  const kind = readInstallKind(form.template[id], form.local[id], value);
  if (form.kind[id] !== kind) {
    if (kind === OBJECT) retireUnionItems(form, id);
    setWorkingContainerRoute(form, id, kind);
  }
  return kind;
}
