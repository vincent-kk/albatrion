import type { SelectionPlan } from '../../../../../../../structures/graph/types/selection';
import type { InstanceMap } from '../../../../../../../structures/state/types/occurrenceTable';
import type { State } from '../../../../../../../structures/state/types/state';
import { appliesFromAbove } from '../../../../../../../structures/state/utils/readings/appliesFromAbove';
import { collectApplied } from '../../../../../../../structures/state/utils/selections/collectApplied';

/**
 * Read the kinds that the declarations of an address accept together where the address shows no field: those that the
 * conditions around it let apply.
 * @param state - The form as the wave found it; read only.
 * @param plan - The declarations of the address.
 * @param instance - The instance the address is in.
 * @returns A bit set of the `K_*` constants, or undefined when none of the declarations applies.
 */
export function readAppliedKinds(
  state: State,
  plan: SelectionPlan,
  instance: InstanceMap,
): number | undefined {
  const { selections, accept } = plan.resolve(
    collectApplied(plan, (guard) =>
      appliesFromAbove(state, instance, { guards: [guard] }),
    ),
  );
  return selections.length > 0 ? accept : undefined;
}
