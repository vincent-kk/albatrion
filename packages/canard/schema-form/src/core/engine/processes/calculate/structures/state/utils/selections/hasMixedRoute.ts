import type { FormReading } from '../../types/formReading';

/**
 * Tell whether one field is an object or a list by its value (`Graph.sourceRoutes`), so that what lies below it changes with the value.
 * @param state - The form.
 * @param id - The field.
 */
export const hasMixedRoute = (
  state: Pick<FormReading, 'template' | 'local'>,
  id: number,
): boolean =>
  state.template[id].sourceRoutes?.get(state.local[id])?.isMixed === true;
