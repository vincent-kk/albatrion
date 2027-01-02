import type { FormReading } from '../../../types/formReading';
import { readSelection } from '../../selections/readSelection';
import { readAs } from '../../values/readAs';

/** Apply the acceptance mask of the attached declaration, falling back to the fixed layout's mask. */
export function readSelectedAccepted(state: FormReading, id: number, value: unknown): unknown {
  return readAs(readSelection(state, id)?.accept ?? state.acceptAt[id], value);
}
