import type { Form } from '../../../types/form';
import { readView } from '../readView';

/** Apply the declaration's value projection before interpreting the path reading. */
export function readProjectedView(project: (value: unknown) => unknown, form: Form, id: number, value: unknown): unknown {
  return readView(form, id, project(value) ?? value);
}
