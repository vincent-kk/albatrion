import {
  ARRAY,
  OBJECT,
} from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../../structures/state/types/state';
import { isClosedRegion } from '../../../../../../../structures/state/utils/address/isClosedRegion';
import { findLayoutTwin } from '../../../../../../../structures/state/utils/selections/findLayoutTwin';
import { resolveLiveItem } from '../../../../../../../structures/state/utils/selections/resolveLiveItem';
import { wasFieldName } from '../../../../../utils/install/wasFieldName';
import { findNamedField } from '../findNamedField';
import { type DeclaredPlace, findDeclaredPlace } from './findDeclaredPlace';

/** What declares an address: a field of the form, shown or hidden, a place that has no field yet, or nothing. */
export type Declared = number | DeclaredPlace | undefined;

/**
 * Find what declares the address one step below another, by the declarations in effect as the wave starts. A name that only
 * a piece without effect declares belongs to the object, and nothing declares it.
 * @param state - The form as the wave found it; read only.
 * @param holder - What declares the address above.
 * @param step - The key or the position.
 */
export function findDeclared(
  state: State,
  holder: Declared,
  step: string | number,
): Declared {
  if (typeof holder !== 'number')
    return holder && findDeclaredPlace(state, holder, step);
  const kind = typeof step === 'string' ? OBJECT : ARRAY;
  const graph = state.template[holder];
  const isMixed = graph.sourceRoutes?.get(state.local[holder])?.isMixed;
  const layout = isMixed ? holder : findLayoutTwin(state, holder, kind);
  if (layout < 0) return undefined;
  const place: Omit<DeclaredPlace, 'accept'> = {
    field: [graph, state.local[layout]],
    instance: state.instanceMap[layout],
  };
  if (typeof step === 'string') {
    if (isClosedRegion(state, layout))
      return findDeclaredPlace(state, place, step);
    const field = findNamedField(state, layout, step);
    return field < 0 ? undefined : field;
  }
  const row =
    state.kind[layout] === ARRAY ? state.items[layout]?.[step] : undefined;
  if (row === undefined) return findDeclaredPlace(state, place, step);
  return wasFieldName(state, row) ? resolveLiveItem(state, row) : undefined;
}
