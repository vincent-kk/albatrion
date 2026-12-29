import {
  ARRAY,
  OBJECT,
} from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { InstanceMap } from '../../../../../../../structures/state/types/occurrenceTable';
import type { State } from '../../../../../../../structures/state/types/state';
import { readLayoutCoordinate } from '../../../../../../../structures/state/utils/selections/readLayoutCoordinate';
import { bindPlace } from '../../../../../utils/instances/bindPlace';
import type { InputField } from '../../../../types/inputField';
import { readAppliedKinds } from './readAppliedKinds';

/** A place that has no field yet, such as one in a row the wave gives, and that a declaration in effect around it declares. */
export interface DeclaredPlace {
  /** The declaration. */
  readonly field: InputField;
  /** The instance the field would be in, for the conditions around it. */
  readonly instance: InstanceMap;
  /** The kinds the declarations accept together, a bit set of the `K_*` constants. */
  readonly accept: number;
}

/**
 * Find what declares the place one step below another, where no field stands. The conditions around the place count as the
 * form has them; one inside it has nothing to read yet, so what it would bring declares nothing.
 * @param state - The form as the wave found it; read only.
 * @param holder - The declaration of the address above, with its instance.
 * @param step - The key or the position.
 * @returns The place, or undefined where only a condition inside it could declare it.
 */
export function findDeclaredPlace(
  state: State,
  { field: [graph, local], instance }: Omit<DeclaredPlace, 'accept'>,
  step: string | number,
): DeclaredPlace | undefined {
  const isKey = typeof step === 'string';
  const isMixed = graph.sourceRoutes?.get(local)?.isMixed;
  const layout = isMixed
    ? local
    : readLayoutCoordinate(graph, local, isKey ? OBJECT : ARRAY);
  if (layout < 0) return undefined;
  const prefix = graph.prefix[layout];
  const region = isKey
    ? graph.propertyRegions?.get(layout)
    : (prefix?.[step] ?? graph.template[layout]);
  if (region?.isUndeclared || (!isKey && !region)) return undefined;
  const below = region ?? graph;
  const child = isKey
    ? below.childByKey[region ? 0 : layout]?.get(step)?.[0]
    : 0;
  if (child === undefined) return undefined;
  const position = isKey ? 0 : Math.min(step, prefix?.length ?? 0);
  const answers = graph.answersAt?.get(layout)?.[position];
  const inside = region ? bindPlace(region, instance, answers) : instance;
  const plan = below.selections?.get(child);
  const accept = plan
    ? readAppliedKinds(state, plan, inside)
    : below.accept[child];
  return accept === undefined
    ? undefined
    : { field: [below, child], instance: inside, accept };
}
