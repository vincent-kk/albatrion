import type { FormReading } from '../../../types/formReading';
import { readView } from '../readView';

/** Apply the declaration's value projection before interpreting the path reading. */
export function readProjectedView(project: (value: unknown) => unknown, state: FormReading, id: number, value: unknown): unknown {
  return readView(state, id, project(value) ?? value);
}
