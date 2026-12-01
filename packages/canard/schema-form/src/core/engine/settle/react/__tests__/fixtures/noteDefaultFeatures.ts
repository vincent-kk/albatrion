import { atOrBelow } from '../../../../__tests__/step-reference/atOrBelow';
import type { chooseNextDefault } from '../../../../__tests__/step-reference/settleInput/chooseNextDefault';
import { formCoverage } from './formCoverage';

/**
 * Record concrete default, load and shape witnesses in a form's solved states.
 * @param input - Reference selection arguments at a completed solution.
 * @param choice - Reference default chosen in this solution, if one exists.
 */
export function noteDefaultFeatures(
  [fields, solved, , marks, load]: Parameters<typeof chooseNextDefault>,
  choice: ReturnType<typeof chooseNextDefault>,
): void {
  const { features, pending } = formCoverage;
  if (fields.some(({ position }) => position.length > 0))
    features.add('array positions');
  if (
    fields.some(({ itemIndex, slot }) => itemIndex !== undefined &&
      [...solved.effects.gates.values()].some((patches) =>
        patches.some((patch) => patch.instance === slot.id && patch.facets.types !== undefined),
      ),
    )
  )
    features.add('item kinds');
  if (
    pending?.marks === marks &&
    marks.has(pending.slot) &&
    fields.some(
      ({ slot }) =>
        pending.solved.projection.bySlot.get(slot.id)?.isLive !== true &&
        solved.projection.bySlot.get(slot.id)?.isLive === true &&
        [...solved.effects.gates.values()].some((patches) =>
          patches.some((patch) => patch.instance === slot.id),
        ),
    )
  )
    features.add('defaults opening a condition');
  formCoverage.pending = undefined;
  if (!choice) return;
  const { field } = choice;
  formCoverage.pending = { marks, slot: field.slot.id, solved };
  if (
    fields.some(
      (parent) =>
        parent.path !== field.path &&
        atOrBelow(parent.path, field.path) &&
        solved.projection.selected.get(parent.slot.id)?.defaultValue !==
          undefined,
    )
  )
    features.add('nested defaults');
  if (
    load?.covers(field.path) &&
    load
      .forReadings(solved.projection.readings)
      .owns(field.parent?.path ?? field.path)
  )
    features.add('defaults under load protection');
}
