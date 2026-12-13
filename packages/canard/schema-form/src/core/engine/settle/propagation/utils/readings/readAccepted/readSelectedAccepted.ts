import type { Form } from '../../../types/form';
import { readSelection } from '../../selections/readSelection';
import { readAs } from '../../values/readAs';

/** Apply the acceptance mask of the attached declaration, falling back to the fixed layout's mask. */
export function readSelectedAccepted(form: Form, id: number, value: unknown): unknown {
  return readAs(readSelection(form, id)?.accept ?? form.acceptAt[id], value);
}
