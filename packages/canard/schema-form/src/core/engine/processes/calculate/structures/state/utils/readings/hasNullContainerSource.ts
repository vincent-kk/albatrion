import { acceptsNullContainer } from './acceptsNullContainer';
import type { Form } from '../../types/form';

/**
 * Tell whether a branch currently reads its null source and closes its children (MODEL 110, 140).
 * @param form - The working sources and selected kinds.
 * @param id - The field occurrence.
 * @returns Whether the field is a container with an accepted null source.
 */
export function hasNullContainerSource(form: Form, id: number): boolean {
  return form.stored[form.slot[id]] === null && acceptsNullContainer(form.template[id], form.local[id]);
}
